"""
GraphSnapshotBuilder — replays MemoryEvents forward to reconstruct graph state
at every step.

Design
──────
The builder owns a mutable dict of NodeState objects keyed by node UUID.
Because NodeState is a frozen dataclass, "mutations" are replacements:
    _states[id] = _states[id].evolve(importance=new_value)

When apply() is called, the builder:
  1. Mutates _states to reflect the event
  2. Returns an immutable (GraphSnapshot, HighlightedChange | None) pair

Determinism guarantee
─────────────────────
Applying the same ordered list of events always produces the same frames.
The initial node content is reconstructed by reversing UPDATE events so that
CREATED frames show the content at creation time, not the current DB value.

Edges
─────
Edges are append-only (no edge update events yet).  All edges are included
in every snapshot from the start; the frontend can filter by active nodes.
"""

import uuid
from collections import defaultdict

from app.models.memory_event import MemoryEvent
from app.models.memory_node import MemoryNode
from app.models.graph_edge import GraphEdge
from app.replay.models import (
    EdgeState,
    GraphSnapshot,
    HighlightedChange,
    HighlightKind,
    NodeState,
)


class GraphSnapshotBuilder:
    """
    Stateful builder: call apply() once per event, in step order.

    Constructor args:
        nodes_by_id  — dict of all MemoryNodes in the session (current DB state)
        edges        — list of all GraphEdges in the session

    The builder precomputes each node's content at creation time before
    the first apply() call.
    """

    def __init__(
        self,
        nodes_by_id: dict[uuid.UUID, MemoryNode],
        edges: list[GraphEdge],
        events: list[MemoryEvent],        # needed for content reconstruction
    ) -> None:
        self._nodes_by_id = nodes_by_id
        self._edge_states: tuple[EdgeState, ...] = tuple(
            _to_edge_state(e) for e in edges
        )

        # Mutable dict: uuid → current frozen NodeState.
        # Empty until MEMORY_CREATED events are processed.
        self._states: dict[uuid.UUID, NodeState] = {}

        # Precompute creation-time content for every node.
        # Required so CREATED frames show historical content, not current DB value.
        self._initial_content: dict[uuid.UUID, str] = _precompute_initial_content(
            nodes_by_id, events
        )

    # ── Public interface ──────────────────────────────────────────────────

    def apply(
        self, event: MemoryEvent
    ) -> tuple[GraphSnapshot, HighlightedChange | None]:
        """
        Apply one event to the builder state.
        Returns a snapshot of the graph after this event and the change record.
        """
        change = self._dispatch(event)
        snapshot = self._snapshot(event.step)
        return snapshot, change

    # ── Event dispatch ────────────────────────────────────────────────────

    def _dispatch(self, event: MemoryEvent) -> HighlightedChange | None:
        node_id = event.memory_node_id
        etype   = event.event_type
        data    = event.event_data or {}

        if etype == "MEMORY_CREATED":
            return self._on_created(node_id, data) if node_id else None

        if etype == "MEMORY_UPDATED":
            return self._on_updated(node_id, data) if node_id else None

        if etype == "MEMORY_RETRIEVED":
            return self._on_reinforced(node_id, data) if node_id else None

        if etype == "MEMORY_CONFLICT":
            return self._on_weakened(node_id, data) if node_id else None

        if etype == "MEMORY_FORGOTTEN":
            return self._on_forgotten(node_id, data) if node_id else None

        if etype == "MEMORY_RESTORED":
            return self._on_restored(node_id, data) if node_id else None

        return None

    # ── Per-event handlers ────────────────────────────────────────────────

    def _on_created(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        db_node = self._nodes_by_id.get(node_id)
        if db_node is None:
            return None

        content    = self._initial_content.get(node_id, db_node.content)
        importance = int(data.get("importance", db_node.importance))
        mem_type   = str(data.get("type", db_node.memory_type))

        state = NodeState(
            id=          node_id,
            content=     content,
            memory_type= mem_type,
            importance=  importance,
            confidence=  db_node.confidence,
            is_active=   True,
            created_at=  db_node.created_at,
        )
        self._states[node_id] = state
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.NEW,
            before=    None,
            after={    "content": content, "importance": importance, "type": mem_type },
        )

    def _on_updated(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        if node_id not in self._states:
            return None
        old_content = data.get("old", self._states[node_id].content)
        new_content = data.get("new", self._states[node_id].content)
        self._states[node_id] = self._states[node_id].evolve(content=new_content)
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.UPDATED,
            before=    {"content": old_content},
            after={    "content": new_content},
        )

    def _on_reinforced(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        if node_id not in self._states:
            return None
        old = self._states[node_id]
        new_imp  = int(data.get("new_importance",  old.importance))
        new_conf = float(data.get("new_confidence", old.confidence))
        self._states[node_id] = old.evolve(
            importance=new_imp, confidence=new_conf, is_active=True
        )
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.REINFORCED,
            before=    {"importance": old.importance, "confidence": old.confidence},
            after={    "importance": new_imp,         "confidence": new_conf},
        )

    def _on_weakened(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        if node_id not in self._states:
            return None
        old = self._states[node_id]
        new_imp  = max(0,   old.importance - 15)
        new_conf = max(0.0, old.confidence - 0.15)
        self._states[node_id] = old.evolve(importance=new_imp, confidence=new_conf)
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.WEAKENED,
            before=    {"importance": old.importance, "confidence": old.confidence},
            after={    "importance": new_imp,         "confidence": new_conf},
        )

    def _on_forgotten(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        if node_id not in self._states:
            return None
        self._states[node_id] = self._states[node_id].evolve(is_active=False)
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.FORGOTTEN,
            before=    {"is_active": True},
            after={    "is_active": False},
        )

    def _on_restored(self, node_id: uuid.UUID, data: dict) -> HighlightedChange | None:
        if node_id not in self._states:
            return None
        self._states[node_id] = self._states[node_id].evolve(is_active=True)
        return HighlightedChange(
            memory_id= node_id,
            kind=      HighlightKind.REINFORCED,
            before=    {"is_active": False},
            after={    "is_active": True},
        )

    # ── Snapshot ──────────────────────────────────────────────────────────

    def _snapshot(self, step: int) -> GraphSnapshot:
        """
        Capture the current state as an immutable GraphSnapshot.

        Because NodeState is a frozen dataclass, we hold references safely —
        each entry in self._states[k] is replaced (not mutated) by the next
        event, so old snapshots keep their references valid.
        """
        active_count = sum(1 for s in self._states.values() if s.is_active)
        return GraphSnapshot(
            nodes=    tuple(self._states.values()),
            edges=    self._edge_states,
            metadata= {
                "step":         step,
                "total_nodes":  len(self._states),
                "active_nodes": active_count,
            },
        )


# ── Module-level helpers ──────────────────────────────────────────────────

def _precompute_initial_content(
    nodes_by_id: dict[uuid.UUID, MemoryNode],
    events: list[MemoryEvent],
) -> dict[uuid.UUID, str]:
    """
    For each node that has been updated at least once, walk UPDATE events
    from newest to oldest to find the content at creation time.

    Nodes with no UPDATE events keep their current DB content (unchanged).
    """
    # Collect UPDATE events per node, newest-first
    updates_by_node: dict[uuid.UUID, list[MemoryEvent]] = defaultdict(list)
    for evt in events:
        if evt.event_type == "MEMORY_UPDATED" and evt.memory_node_id:
            updates_by_node[evt.memory_node_id].append(evt)
    for lst in updates_by_node.values():
        lst.sort(key=lambda e: e.step, reverse=True)

    initial: dict[uuid.UUID, str] = {}
    for node_id, node in nodes_by_id.items():
        content = node.content
        # Reverse-replay: each UPDATE carries {"old": ..., "new": ...}
        # Walking newest→oldest, "old" of the oldest update = creation content
        for evt in updates_by_node.get(node_id, []):
            if evt.event_data and "old" in evt.event_data:
                content = evt.event_data["old"]
        initial[node_id] = content

    return initial


def _to_edge_state(edge: GraphEdge) -> EdgeState:
    return EdgeState(
        id=             edge.id,
        source_node_id= edge.source_node_id,
        target_node_id= edge.target_node_id,
        label=          edge.label,
        created_at=     edge.created_at,
    )
