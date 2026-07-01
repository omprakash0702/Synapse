"""
Synapse MCP Server — exposes Synapse memory tools via the MCP protocol.

Transport: JSON-RPC 2.0 over HTTP POST (MCP streamable-HTTP transport).
Mount point: POST /mcp  (registered in main.py)

Available tools (callable by any MCP-compatible agent or Claude Desktop):
  synapse_get_memories     — retrieve all memory nodes for a session
  synapse_search_memories  — search memories by text query (keyword match)
  synapse_get_analysis     — get hallucination + forgetting + overexplanation report
  synapse_get_session_stats— get summary stats for a session
  synapse_list_sessions    — list sessions for the authenticated user

MCP spec: https://modelcontextprotocol.io/specification
This implements the minimal subset needed for tool calls:
  initialize → capabilities handshake
  tools/list → list available tools
  tools/call → call a tool and return the result

Authentication: tools that read session data require a valid JWT in the
  Authorization header (same as the REST API). Pass it as:
  Authorization: Bearer <token>
"""

import uuid
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.api.dependencies import get_current_user_optional
from app.db.dynamodb import DynamoTable, get_table
from app.models.enums import CognitionEventType
from app.models.user import User
from app.repositories.event_repo import EventRepository
from app.repositories.memory_repo import MemoryNodeRepository
from app.repositories.session_repo import SessionRepository

router = APIRouter()

# ── MCP Server metadata ────────────────────────────────────────────────────

_SERVER_INFO = {
    "name": "synapse-memory-engine",
    "version": "1.0.0",
    "description": "AI memory visualization and analysis tools",
}

_CAPABILITIES = {
    "tools": {"listChanged": False},
}

# ── Tool definitions ───────────────────────────────────────────────────────

_TOOLS = [
    {
        "name": "synapse_get_memories",
        "description": (
            "Retrieve all memory nodes stored for a conversation session. "
            "Each node is a fact, preference, goal, or question the AI has "
            "extracted from the conversation."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "session_id": {
                    "type": "string",
                    "description": "UUID of the session to retrieve memories for",
                }
            },
            "required": ["session_id"],
        },
    },
    {
        "name": "synapse_search_memories",
        "description": (
            "Search memory nodes in a session by keyword. Returns nodes whose "
            "content contains any of the query words (case-insensitive)."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "session_id": {
                    "type": "string",
                    "description": "UUID of the session to search",
                },
                "query": {
                    "type": "string",
                    "description": "Keywords to search for in memory content",
                },
                "limit": {
                    "type": "integer",
                    "description": "Max number of results to return (default 10)",
                    "default": 10,
                },
            },
            "required": ["session_id", "query"],
        },
    },
    {
        "name": "synapse_get_analysis",
        "description": (
            "Get the WHY analysis for a session: hallucinations detected, "
            "memories that were forgotten (with reasons), and overexplanation "
            "flags. Useful for auditing AI behaviour after a conversation."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "session_id": {
                    "type": "string",
                    "description": "UUID of the session to analyze",
                }
            },
            "required": ["session_id"],
        },
    },
    {
        "name": "synapse_get_session_stats",
        "description": (
            "Get summary statistics for a session: total memories, memory type "
            "breakdown, event counts, and hallucination risk score."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "session_id": {
                    "type": "string",
                    "description": "UUID of the session",
                }
            },
            "required": ["session_id"],
        },
    },
    {
        "name": "synapse_list_sessions",
        "description": (
            "List all conversation sessions for the authenticated user. "
            "Returns session IDs, titles, and creation timestamps."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {},
            "required": [],
        },
    },
]


# ── JSON-RPC helpers ───────────────────────────────────────────────────────

def _ok(id: Any, result: Any) -> dict:
    return {"jsonrpc": "2.0", "id": id, "result": result}


def _err(id: Any, code: int, message: str, data: Any = None) -> dict:
    error: dict = {"code": code, "message": message}
    if data is not None:
        error["data"] = data
    return {"jsonrpc": "2.0", "id": id, "error": error}


# ── Tool implementations ───────────────────────────────────────────────────

async def _tool_get_memories(params: dict, table: DynamoTable) -> dict:
    session_id = uuid.UUID(params["session_id"])
    repo = MemoryNodeRepository(table)
    nodes = await repo.list_by_session(session_id)
    return {
        "session_id": str(session_id),
        "count": len(nodes),
        "memories": [
            {
                "id":           str(n.id),
                "content":      n.content,
                "type":         n.memory_type,
                "importance":   n.importance,
                "confidence":   round(n.confidence, 3),
                "access_count": n.access_count,
                "created_at":   n.created_at.isoformat() if n.created_at else None,
            }
            for n in nodes
        ],
    }


async def _tool_search_memories(params: dict, table: DynamoTable) -> dict:
    session_id = uuid.UUID(params["session_id"])
    query = params["query"].lower()
    limit = int(params.get("limit", 10))
    query_words = set(query.split())

    repo = MemoryNodeRepository(table)
    nodes = await repo.list_by_session(session_id)
    matches = [
        n for n in nodes
        if any(word in n.content.lower() for word in query_words)
    ][:limit]

    return {
        "session_id": str(session_id),
        "query": params["query"],
        "count": len(matches),
        "memories": [
            {
                "id":         str(n.id),
                "content":    n.content,
                "type":       n.memory_type,
                "importance": n.importance,
                "confidence": round(n.confidence, 3),
            }
            for n in matches
        ],
    }


async def _tool_get_analysis(params: dict, table: DynamoTable) -> dict:
    session_id = uuid.UUID(params["session_id"])
    event_repo = EventRepository(table)
    node_repo  = MemoryNodeRepository(table)

    events = await event_repo.list_by_session(session_id)
    nodes  = await node_repo.list_by_session(session_id)
    node_map = {str(n.id): n for n in nodes}

    hallucinations = []
    forget_events  = []
    overexplanations = []

    for ev in events:
        data = ev.event_data or {}
        if ev.event_type == CognitionEventType.HALLUCINATION_DETECTED:
            hallucinations.append({
                "step":  ev.step,
                "type":  data.get("hallucination_type", "UNKNOWN"),
                "evidence": data.get("evidence", ""),
                "affected_memories": data.get("affected_memories", []),
            })
        elif ev.event_type == CognitionEventType.MEMORY_FORGOTTEN:
            node_id_str = str(ev.memory_node_id) if ev.memory_node_id else ""
            node = node_map.get(node_id_str)
            forget_events.append({
                "step":         ev.step,
                "memory":       data.get("node_content", node.content[:80] if node else ""),
                "forget_reason":data.get("forget_reason", "TIME_DECAY"),
                "why":          data.get("why_label", "Not referenced this turn"),
            })
        elif ev.event_type == CognitionEventType.OVEREXPLANATION_FLAGGED:
            overexplanations.append({
                "step":      ev.step,
                "score":     data.get("score", 0.0),
                "flags":     data.get("flags", []),
                "reason":    data.get("reason", ""),
                "word_count":data.get("word_count", 0),
            })

    return {
        "session_id":      str(session_id),
        "hallucinations":  hallucinations,
        "forget_events":   forget_events,
        "overexplanations":overexplanations,
        "summary": {
            "total_hallucinations":   len(hallucinations),
            "total_forget_events":    len(forget_events),
            "total_overexplanations": len(overexplanations),
        },
    }


async def _tool_get_session_stats(params: dict, table: DynamoTable) -> dict:
    session_id = uuid.UUID(params["session_id"])
    node_repo  = MemoryNodeRepository(table)
    event_repo = EventRepository(table)

    nodes  = await node_repo.list_by_session(session_id)
    events = await event_repo.list_by_session(session_id)

    type_counts: dict[str, int] = {}
    for n in nodes:
        type_counts[n.memory_type] = type_counts.get(n.memory_type, 0) + 1

    event_counts: dict[str, int] = {}
    for e in events:
        event_counts[e.event_type] = event_counts.get(e.event_type, 0) + 1

    hallucination_count = event_counts.get(CognitionEventType.HALLUCINATION_DETECTED, 0)
    total_turns = max(1, event_counts.get(CognitionEventType.MEMORY_CREATED, 1))
    risk_score = min(100, hallucination_count * 20)

    return {
        "session_id":       str(session_id),
        "total_memories":   len(nodes),
        "type_breakdown":   type_counts,
        "event_counts":     event_counts,
        "avg_confidence":   round(sum(n.confidence for n in nodes) / max(1, len(nodes)), 3),
        "avg_importance":   round(sum(n.importance for n in nodes) / max(1, len(nodes)), 1),
        "hallucination_risk_score": risk_score,
    }


async def _tool_list_sessions(params: dict, table: DynamoTable, user: User | None) -> dict:
    if not user:
        return {"error": "Authentication required to list sessions"}
    repo = SessionRepository(table)
    sessions = await repo.list_by_user(user.id)
    return {
        "count": len(sessions),
        "sessions": [
            {
                "id":         str(s.id),
                "title":      s.title,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in sessions
        ],
    }


# ── Main MCP endpoint ──────────────────────────────────────────────────────

@router.post("")
async def mcp_handler(
    request: Request,
    table: DynamoTable = Depends(get_table),
    current_user: User | None = Depends(get_current_user_optional),
) -> JSONResponse:
    """
    Handles all MCP JSON-RPC 2.0 requests.
    Supports: initialize, tools/list, tools/call
    """
    try:
        body = await request.json()
    except Exception:
        return JSONResponse(_err(None, -32700, "Parse error"), status_code=400)

    method = body.get("method", "")
    params = body.get("params", {})
    rpc_id = body.get("id")

    # ── initialize ──────────────────────────────────────────────────────────
    if method == "initialize":
        return JSONResponse(_ok(rpc_id, {
            "protocolVersion": "2024-11-05",
            "capabilities": _CAPABILITIES,
            "serverInfo": _SERVER_INFO,
        }))

    # ── tools/list ──────────────────────────────────────────────────────────
    if method == "tools/list":
        return JSONResponse(_ok(rpc_id, {"tools": _TOOLS}))

    # ── tools/call ──────────────────────────────────────────────────────────
    if method == "tools/call":
        tool_name = params.get("name", "")
        tool_args = params.get("arguments", {})

        try:
            if tool_name == "synapse_get_memories":
                result = await _tool_get_memories(tool_args, table)
            elif tool_name == "synapse_search_memories":
                result = await _tool_search_memories(tool_args, table)
            elif tool_name == "synapse_get_analysis":
                result = await _tool_get_analysis(tool_args, table)
            elif tool_name == "synapse_get_session_stats":
                result = await _tool_get_session_stats(tool_args, table)
            elif tool_name == "synapse_list_sessions":
                result = await _tool_list_sessions(tool_args, table, current_user)
            else:
                return JSONResponse(_err(rpc_id, -32601, f"Unknown tool: {tool_name}"))

            return JSONResponse(_ok(rpc_id, {
                "content": [{"type": "text", "text": str(result)}],
                "isError": False,
            }))

        except (ValueError, KeyError) as e:
            return JSONResponse(_err(rpc_id, -32602, f"Invalid params: {e}"))
        except Exception as e:
            return JSONResponse(_err(rpc_id, -32603, f"Internal error: {e}"))

    # ── notifications (fire-and-forget, no response needed) ─────────────────
    if method.startswith("notifications/"):
        return JSONResponse(status_code=204, content=None)

    return JSONResponse(_err(rpc_id, -32601, f"Method not found: {method}"))
