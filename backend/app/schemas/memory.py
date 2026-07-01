"""
Pydantic schemas for MemoryNode and GraphEdge.

MemoryNodeResponse — a single memory node
GraphEdgeResponse  — a directed edge between two nodes
GraphResponse      — nodes + edges combined (used by GET /graph/{session_id})
"""

import uuid
from datetime import datetime

from pydantic import BaseModel


class MemoryNodeResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    content: str
    created_at: datetime
    last_updated_at: datetime

    model_config = {"from_attributes": True}


class GraphEdgeResponse(BaseModel):
    id: uuid.UUID
    source_node_id: uuid.UUID
    target_node_id: uuid.UUID
    label: str | None

    model_config = {"from_attributes": True}


class GraphResponse(BaseModel):
    session_id: uuid.UUID
    nodes: list[MemoryNodeResponse]
    edges: list[GraphEdgeResponse]
