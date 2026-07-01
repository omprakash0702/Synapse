"""
ReplayEngine — entry point for the replay pipeline.

replay_session(session_id) is the single public method.
It loads all session data in three parallel-ish DB calls, then
passes everything to TimelineBuilder and GraphSnapshotBuilder.

The engine does NOT call the LLM.
The engine does NOT write to the database.
Every output is derived purely from stored MemoryEvents.

Determinism: the same set of MemoryEvents always produces the
same ReplayResult.  Frame identity is step-number only — no
random UUIDs or current timestamps are introduced.
"""

import uuid
from collections import Counter

from app.core.logging import get_logger
from app.db.dynamodb import DynamoTable
from app.models.memory_event import MemoryEvent
from app.models.memory_node import MemoryNode
from app.models.graph_edge import GraphEdge
from app.replay.graph_builder import GraphSnapshotBuilder
from app.replay.models import (
    FrameStatistics,
    ReplayFrame,
    ReplayResult,
    ReplayStatistics,
)
from app.replay.timeline import TimelineBuilder
from app.repositories.event_repo import EventRepository
from app.repositories.memory_repo import GraphEdgeRepository, MemoryNodeRepository

logger = get_logger(__name__)


class ReplayEngine:
    """
    Stateless orchestrator — safe to create per request.

    Takes pre-built repository instances so the engine itself is
    independently testable without a real DynamoDB connection.
    """

    def __init__(
        self,
        node_repo: MemoryNodeRepository,
        edge_repo: GraphEdgeRepository,
        event_repo: EventRepository,
    ) -> None:
        self._nodes  = node_repo
        self._edges  = edge_repo
        self._events = event_repo

    # ── Public interface ──────────────────────────────────────────────────

    async def replay_session(self, session_id: uuid.UUID) -> ReplayResult:
        """
        Build the complete replay for one session.

        Steps:
          1. Load events (ordered by step), nodes, and edges from DynamoDB
          2. Build a node lookup dict and precompute initial contents
          3. Walk events forward through GraphSnapshotBuilder → ReplayFrames
          4. Build TimelineItems in parallel
          5. Compute session-level statistics
          6. Return the immutable ReplayResult
        """
        # ── Load data ──────────────────────────────────────────────────────
        events     = await self._events.list_by_session(session_id)  # step-order
        nodes_list = await self._nodes.list_by_session(session_id)
        edges_list = await self._edges.list_by_session(session_id)

        nodes_by_id: dict[uuid.UUID, MemoryNode] = {n.id: n for n in nodes_list}

        logger.debug(
            f"[{session_id}] Replay: {len(events)} events, "
            f"{len(nodes_list)} nodes, {len(edges_list)} edges"
        )

        # ── Empty session guard ────────────────────────────────────────────
        if not events:
            return ReplayResult(
                session_id=session_id,
                frames=(),
                timeline=(),
                statistics=ReplayStatistics(
                    total_steps=0, total_nodes=0, total_edges=0,
                    event_type_counts={}, peak_active_nodes=0,
                ),
            )

        # ── Build timeline ─────────────────────────────────────────────────
        timeline_items = TimelineBuilder.build(events, nodes_by_id)

        # ── Build frames via GraphSnapshotBuilder ──────────────────────────
        builder = GraphSnapshotBuilder(
            nodes_by_id=nodes_by_id,
            edges=edges_list,
            events=events,
        )
        frames = _build_frames(events, builder)

        # ── Session-level statistics ───────────────────────────────────────
        stats = _compute_statistics(
            events=events,
            frames=frames,
            total_nodes=len(nodes_list),
            total_edges=len(edges_list),
        )

        return ReplayResult(
            session_id= session_id,
            frames=     tuple(frames),
            timeline=   tuple(timeline_items),
            statistics= stats,
        )


# ── Private helpers ───────────────────────────────────────────────────────

def _build_frames(
    events: list[MemoryEvent],
    builder: GraphSnapshotBuilder,
) -> list[ReplayFrame]:
    """
    Walk every event through the builder and produce one ReplayFrame per step.
    """
    frames: list[ReplayFrame] = []

    for event in events:
        snapshot, change = builder.apply(event)

        highlighted = (change,) if change is not None else ()
        stats = FrameStatistics(
            active_nodes= snapshot.metadata.get("active_nodes", 0),
            total_nodes=  snapshot.metadata.get("total_nodes",  0),
            total_edges=  len(snapshot.edges),
        )
        frames.append(
            ReplayFrame(
                step=                event.step,
                timestamp=           event.created_at,
                event_id=            event.id,
                event_type=          event.event_type,
                graph=               snapshot,
                highlighted_changes= highlighted,
                statistics=          stats,
            )
        )

    return frames


def _compute_statistics(
    events:      list[MemoryEvent],
    frames:      list[ReplayFrame],
    total_nodes: int,
    total_edges: int,
) -> ReplayStatistics:
    type_counts = Counter(e.event_type for e in events)
    peak_active = max((f.statistics.active_nodes for f in frames), default=0)
    return ReplayStatistics(
        total_steps=       len(events),
        total_nodes=       total_nodes,
        total_edges=       total_edges,
        event_type_counts= dict(type_counts),
        peak_active_nodes= peak_active,
    )


# ── Convenience factory ───────────────────────────────────────────────────

def make_engine(table: DynamoTable) -> ReplayEngine:
    """Wire up a ReplayEngine from a DynamoDB Table resource."""
    return ReplayEngine(
        node_repo=  MemoryNodeRepository(table),
        edge_repo=  GraphEdgeRepository(table),
        event_repo= EventRepository(table),
    )
