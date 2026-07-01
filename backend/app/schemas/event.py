"""
Pydantic schemas for MemoryEvent, Timeline, and Replay.

Existing schemas (unchanged):
  MemoryEventResponse  — a single raw cognition event
  TimelineResponse     — ordered list of raw events (GET /events/)

New schemas for the Replay Engine (GET /timeline/):
  TimelineItemResponse     — human-readable event summary
  ReplayNodeResponse       — node state at one replay step
  HighlightedChangeResponse — what changed at one step
  FrameStatisticsResponse   — per-frame counts
  ReplayFrameResponse       — full self-contained replay step
  ReplayStatisticsResponse  — session-level statistics
  ReplayResponse            — complete replay payload
"""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.schemas.memory import GraphEdgeResponse


# ── Existing schemas (unchanged) ──────────────────────────────────────────

class MemoryEventResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    memory_node_id: uuid.UUID | None
    event_type: str
    step: int
    event_data: dict[str, Any] | None
    created_at: datetime

    model_config = {"from_attributes": True}


class TimelineResponse(BaseModel):
    session_id: uuid.UUID
    total_steps: int
    events: list[MemoryEventResponse]


# ── Replay Engine schemas ─────────────────────────────────────────────────

class TimelineItemResponse(BaseModel):
    """One entry in the ordered replay timeline (human-readable)."""
    step:       int
    timestamp:  datetime
    event_id:   uuid.UUID
    event_type: str
    memory_id:  uuid.UUID | None
    summary:    str


class ReplayNodeResponse(BaseModel):
    """
    Node state at one specific replay step.
    Extends the base node fields with cognition scores and is_active.
    """
    id:          uuid.UUID
    content:     str
    memory_type: str
    importance:  int
    confidence:  float
    is_active:   bool
    created_at:  datetime


class HighlightedChangeResponse(BaseModel):
    """What changed at this step for one memory node."""
    memory_id: uuid.UUID
    kind:      str              # HighlightKind value: NEW, UPDATED, etc.
    before:    dict | None
    after:     dict | None


class FrameStatisticsResponse(BaseModel):
    active_nodes: int
    total_nodes:  int
    total_edges:  int


class ReplayFrameResponse(BaseModel):
    """
    A self-contained snapshot for one cognition step.

    The frontend can render any frame independently without
    replaying from the beginning each time.
    """
    step:                int
    timestamp:           datetime
    event_id:            uuid.UUID
    event_type:          str
    memory_nodes:        list[ReplayNodeResponse]
    memory_edges:        list[GraphEdgeResponse]
    highlighted_changes: list[HighlightedChangeResponse]
    statistics:          FrameStatisticsResponse


class ReplayStatisticsResponse(BaseModel):
    total_steps:       int
    total_nodes:       int
    total_edges:       int
    event_type_counts: dict[str, int]
    peak_active_nodes: int


class ReplayResponse(BaseModel):
    """
    Complete replay payload for one session (GET /timeline/{session_id}).

    frames    — one ReplayFrame per cognition event, in step order
    timeline  — human-readable summary list (same order as frames)
    statistics — session-level aggregates
    """
    session_id: uuid.UUID
    frames:     list[ReplayFrameResponse]
    timeline:   list[TimelineItemResponse]
    statistics: ReplayStatisticsResponse
