"""
Analysis route — GET /analysis/{session_id}

Returns a structured WHY report for a session, covering:
  - Hallucinations detected (with type, evidence, affected memories)
  - Memory forget reasons (TOKEN_PRESSURE, TIME_DECAY, DISPLACED, LOW_IMPORTANCE)
  - Overexplanation flags (HEDGING, REPETITION, LOW_SIGNAL, VERBOSE with scores)
  - Provider role map (which LLM is doing what)
  - Session-level summary statistics

This endpoint reads persisted events from DynamoDB — the analysis layer
(judge + overexplanation scanner) stores events in real-time as conversations
happen, so this endpoint just structures what's already there.
"""

import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.dependencies import get_current_user
from app.db.dynamodb import DynamoTable, get_table
from app.llm.manager import LLMManager, get_llm_manager
from app.llm.roles import ROLE_DESCRIPTIONS, LLMRole
from app.models.enums import CognitionEventType
from app.models.user import User
from app.repositories.event_repo import EventRepository
from app.repositories.memory_repo import MemoryNodeRepository
from app.services.session_service import SessionService

router = APIRouter()


# ── Response schemas ───────────────────────────────────────────────────────

class ContradictionEvent(BaseModel):
    event_id: str
    step: int
    node_id: str
    existing_content: str
    conflict_text: str
    importance_before: int
    confidence_before: float
    created_at: str


class HallucinationEvent(BaseModel):
    event_id: str
    step: int
    hallucination_type: str
    evidence: str
    affected_memories: list[str]
    judge_provider: str
    user_message_excerpt: str
    response_excerpt: str
    created_at: str


class ForgetEvent(BaseModel):
    event_id: str
    step: int
    node_id: str
    node_content: str
    forget_reason: str
    why_label: str
    importance: int
    confidence: float
    access_count: int
    created_at: str


class OverexplanationEvent(BaseModel):
    event_id: str
    step: int
    score: float
    flags: list[str]
    reason: str
    scanner_provider: str
    word_count: int
    user_message_excerpt: str
    response_excerpt: str
    created_at: str


class ProviderRoleInfo(BaseModel):
    role: str
    provider: str
    description: str


class AnalysisSummary(BaseModel):
    total_hallucinations: int
    total_forget_events: int
    total_overexplanations: int
    forget_by_reason: dict[str, int]
    hallucination_by_type: dict[str, int]
    overexplanation_flags: dict[str, int]
    overall_reliability_score: int  # 0-100


class AnalysisResponse(BaseModel):
    session_id: str
    contradictions: list[ContradictionEvent]   # MEMORY_CONFLICT events (always fires)
    hallucinations: list[HallucinationEvent]   # LLM-judge detected hallucinations
    forget_events: list[ForgetEvent]
    overexplanations: list[OverexplanationEvent]
    provider_roles: list[ProviderRoleInfo]
    summary: AnalysisSummary


# ── Route ──────────────────────────────────────────────────────────────────

@router.get("/{session_id}", response_model=AnalysisResponse)
async def get_analysis(
    session_id: uuid.UUID,
    table: DynamoTable = Depends(get_table),
    llm_manager: LLMManager = Depends(get_llm_manager),
    current_user: User = Depends(get_current_user),
) -> AnalysisResponse:
    """
    Return the full WHY analysis for a session.

    Reads persisted HALLUCINATION_DETECTED, MEMORY_FORGOTTEN, and
    OVEREXPLANATION_FLAGGED events and structures them into a readable report.
    """
    session = await SessionService(table).get_for_user(session_id, current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    event_repo = EventRepository(table)
    node_repo  = MemoryNodeRepository(table)

    all_events = await event_repo.list_by_session(session_id)
    all_nodes  = await node_repo.list_by_session(session_id)
    node_map   = {str(n.id): n for n in all_nodes}

    contradictions:   list[ContradictionEvent]   = []
    hallucinations:   list[HallucinationEvent]   = []
    forget_events:    list[ForgetEvent]          = []
    overexplanations: list[OverexplanationEvent] = []

    for event in all_events:
        data: dict[str, Any] = event.event_data or {}
        ts = event.created_at.isoformat() if event.created_at else ""

        if event.event_type == CognitionEventType.MEMORY_CONFLICT:
            node_id_str = str(event.memory_node_id) if event.memory_node_id else ""
            node = node_map.get(node_id_str)
            contradictions.append(ContradictionEvent(
                event_id=          str(event.id),
                step=              event.step,
                node_id=           node_id_str,
                existing_content=  data.get("existing_text", node.content[:120] if node else ""),
                conflict_text=     data.get("conflict_text", ""),
                importance_before= data.get("importance", node.importance if node else 0),
                confidence_before= data.get("confidence", node.confidence if node else 0.0),
                created_at=        ts,
            ))

        elif event.event_type == CognitionEventType.HALLUCINATION_DETECTED:
            hallucinations.append(HallucinationEvent(
                event_id=            str(event.id),
                step=                event.step,
                hallucination_type=  data.get("hallucination_type", "UNKNOWN"),
                evidence=            data.get("evidence", ""),
                affected_memories=   data.get("affected_memories", []),
                judge_provider=      data.get("judge_provider", "unknown"),
                user_message_excerpt=data.get("user_message", "")[:200],
                response_excerpt=    data.get("response_excerpt", "")[:200],
                created_at=          ts,
            ))

        elif event.event_type == CognitionEventType.MEMORY_FORGOTTEN:
            node_id_str = str(event.memory_node_id) if event.memory_node_id else ""
            node = node_map.get(node_id_str)
            forget_events.append(ForgetEvent(
                event_id=    str(event.id),
                step=        event.step,
                node_id=     node_id_str,
                node_content=data.get("node_content", node.content[:120] if node else ""),
                forget_reason=data.get("forget_reason", "TIME_DECAY"),
                why_label=   data.get("why_label", "Not referenced this turn"),
                importance=  data.get("importance", node.importance if node else 0),
                confidence=  data.get("confidence", node.confidence if node else 0.0),
                access_count=data.get("access_count", node.access_count if node else 0),
                created_at=  ts,
            ))

        elif event.event_type == CognitionEventType.OVEREXPLANATION_FLAGGED:
            overexplanations.append(OverexplanationEvent(
                event_id=            str(event.id),
                step=                event.step,
                score=               float(data.get("score", 0.0)),
                flags=               data.get("flags", []),
                reason=              data.get("reason", ""),
                scanner_provider=    data.get("scanner_provider", "unknown"),
                word_count=          int(data.get("word_count", 0)),
                user_message_excerpt=data.get("user_message", "")[:200],
                response_excerpt=    data.get("response_excerpt", "")[:300],
                created_at=          ts,
            ))

    # ── Provider role map ──────────────────────────────────────────────────
    role_map_raw = llm_manager.role_map()
    provider_roles = [
        ProviderRoleInfo(
            role=role.value,
            provider=role_map_raw.get(role.value, "none"),
            description=ROLE_DESCRIPTIONS.get(role, ""),
        )
        for role in LLMRole
    ]

    # ── Summary statistics ─────────────────────────────────────────────────
    forget_by_reason: dict[str, int] = {}
    for fe in forget_events:
        forget_by_reason[fe.forget_reason] = forget_by_reason.get(fe.forget_reason, 0) + 1

    hallucination_by_type: dict[str, int] = {}
    for he in hallucinations:
        hallucination_by_type[he.hallucination_type] = hallucination_by_type.get(he.hallucination_type, 0) + 1

    overexp_flags: dict[str, int] = {}
    for oe in overexplanations:
        for flag in oe.flags:
            overexp_flags[flag] = overexp_flags.get(flag, 0) + 1

    penalty = (len(hallucinations) * 15) + (len(contradictions) * 8) + (len(overexplanations) * 5)
    reliability = max(0, min(100, 100 - penalty))

    return AnalysisResponse(
        session_id=      str(session_id),
        contradictions=  sorted(contradictions,   key=lambda x: x.step),
        hallucinations=  sorted(hallucinations,   key=lambda x: x.step),
        forget_events=   sorted(forget_events,    key=lambda x: x.step),
        overexplanations=sorted(overexplanations, key=lambda x: x.step),
        provider_roles=  provider_roles,
        summary=AnalysisSummary(
            total_hallucinations=     len(hallucinations),
            total_forget_events=      len(forget_events),
            total_overexplanations=   len(overexplanations),
            forget_by_reason=         forget_by_reason,
            hallucination_by_type=    hallucination_by_type,
            overexplanation_flags=    overexp_flags,
            overall_reliability_score=reliability,
        ),
    )
