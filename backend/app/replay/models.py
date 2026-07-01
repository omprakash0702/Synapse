"""
Internal Replay Engine types.

All node/edge state objects are frozen so that each ReplayFrame holds an
independent snapshot — frames never share mutable references.

The engine builds these; the serializer converts them to Pydantic schemas.
Nothing in this file knows about DynamoDB or FastAPI.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum


# ── Highlight kind ────────────────────────────────────────────────────────

class HighlightKind(str, Enum):
    """Visual hint for the frontend: what changed at this step."""
    NEW        = "NEW"
    UPDATED    = "UPDATED"
    REINFORCED = "REINFORCED"
    WEAKENED   = "WEAKENED"
    FORGOTTEN  = "FORGOTTEN"


# ── Per-node state (immutable) ────────────────────────────────────────────

@dataclass(frozen=True)
class NodeState:
    """
    Snapshot of a single memory node at one replay step.

    Frozen so that the graph builder can accumulate these in a dict and
    return references safely — no copy needed when a step's snapshot
    is built before the next event mutates the dict entry.
    """
    id:          uuid.UUID
    content:     str
    memory_type: str
    importance:  int
    confidence:  float
    is_active:   bool
    created_at:  datetime

    def evolve(self, **changes) -> "NodeState":
        """Return a new NodeState with the given fields replaced."""
        import dataclasses
        return dataclasses.replace(self, **changes)


@dataclass(frozen=True)
class EdgeState:
    """Snapshot of one graph edge (edges are append-only, no updates)."""
    id:             uuid.UUID
    source_node_id: uuid.UUID
    target_node_id: uuid.UUID
    label:          str | None
    created_at:     datetime


# ── Graph snapshot (one per step) ─────────────────────────────────────────

@dataclass(frozen=True)
class GraphSnapshot:
    """
    Complete graph state at one replay step.

    nodes  — all nodes seen so far (active and forgotten)
    edges  — all edges seen so far
    metadata — bookkeeping counts for statistics
    """
    nodes:    tuple[NodeState, ...]
    edges:    tuple[EdgeState, ...]
    metadata: dict = field(default_factory=dict, hash=False, compare=False)


# ── Highlighted change ────────────────────────────────────────────────────

@dataclass(frozen=True)
class HighlightedChange:
    """
    Records what changed at the current step for one memory node.
    before/after contain only the fields that actually changed.
    """
    memory_id: uuid.UUID
    kind:      HighlightKind
    before:    dict | None = field(default=None, hash=False, compare=False)
    after:     dict | None = field(default=None, hash=False, compare=False)


# ── Per-frame statistics ──────────────────────────────────────────────────

@dataclass(frozen=True)
class FrameStatistics:
    active_nodes: int
    total_nodes:  int
    total_edges:  int


# ── Timeline item ─────────────────────────────────────────────────────────

@dataclass(frozen=True)
class TimelineItem:
    """
    One entry in the ordered timeline — a human-readable view of one event.
    """
    step:       int
    timestamp:  datetime
    event_id:   uuid.UUID
    event_type: str
    memory_id:  uuid.UUID | None
    summary:    str


# ── Replay frame ──────────────────────────────────────────────────────────

@dataclass(frozen=True)
class ReplayFrame:
    """
    Self-contained snapshot for one cognition step.

    The frontend can render any frame independently without simulating
    from the beginning every time — all state needed to draw that step
    is contained here.
    """
    step:                int
    timestamp:           datetime
    event_id:            uuid.UUID
    event_type:          str
    graph:               GraphSnapshot
    highlighted_changes: tuple[HighlightedChange, ...]
    statistics:          FrameStatistics


# ── Session-level statistics ──────────────────────────────────────────────

@dataclass(frozen=True)
class ReplayStatistics:
    total_steps:       int
    total_nodes:       int
    total_edges:       int
    event_type_counts: dict  = field(default_factory=dict, hash=False, compare=False)
    peak_active_nodes: int   = 0


# ── Top-level result ──────────────────────────────────────────────────────

@dataclass(frozen=True)
class ReplayResult:
    """
    Complete replay payload for one session.
    Returned by ReplayEngine; consumed by the Serializer.
    """
    session_id:  uuid.UUID
    frames:      tuple[ReplayFrame, ...]
    timeline:    tuple[TimelineItem, ...]
    statistics:  ReplayStatistics
