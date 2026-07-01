"""
Serializer — converts internal replay models to Pydantic API schemas.

Rules
─────
- No internal model types escape this module.
  The caller receives only types from app.schemas.event and app.schemas.memory.
- Every conversion is a pure function.
- UUIDs are kept as uuid.UUID (FastAPI's JSONResponse handles serialization).
- datetimes are kept as timezone-aware datetime objects.

The serializer is the only place that knows about both the internal replay
models and the external API schemas — it is the anti-corruption layer.
"""

from app.replay.models import (
    FrameStatistics,
    GraphSnapshot,
    HighlightedChange,
    ReplayFrame,
    ReplayResult,
    ReplayStatistics,
    TimelineItem,
    NodeState,
    EdgeState,
)
from app.schemas.event import (
    FrameStatisticsResponse,
    HighlightedChangeResponse,
    ReplayFrameResponse,
    ReplayNodeResponse,
    ReplayResponse,
    ReplayStatisticsResponse,
    TimelineItemResponse,
)
from app.schemas.memory import GraphEdgeResponse


def serialize_result(result: ReplayResult) -> ReplayResponse:
    """Convert a complete ReplayResult to the API response schema."""
    return ReplayResponse(
        session_id= result.session_id,
        frames=     [serialize_frame(f) for f in result.frames],
        timeline=   [serialize_timeline_item(t) for t in result.timeline],
        statistics= serialize_statistics(result.statistics),
    )


def serialize_frame(frame: ReplayFrame) -> ReplayFrameResponse:
    return ReplayFrameResponse(
        step=                frame.step,
        timestamp=           frame.timestamp,
        event_id=            frame.event_id,
        event_type=          frame.event_type,
        memory_nodes=        [serialize_node(n) for n in frame.graph.nodes],
        memory_edges=        [serialize_edge(e) for e in frame.graph.edges],
        highlighted_changes= [serialize_change(c) for c in frame.highlighted_changes],
        statistics=          serialize_frame_stats(frame.statistics),
    )


def serialize_timeline_item(item: TimelineItem) -> TimelineItemResponse:
    return TimelineItemResponse(
        step=       item.step,
        timestamp=  item.timestamp,
        event_id=   item.event_id,
        event_type= item.event_type,
        memory_id=  item.memory_id,
        summary=    item.summary,
    )


def serialize_statistics(stats: ReplayStatistics) -> ReplayStatisticsResponse:
    return ReplayStatisticsResponse(
        total_steps=       stats.total_steps,
        total_nodes=       stats.total_nodes,
        total_edges=       stats.total_edges,
        event_type_counts= stats.event_type_counts,
        peak_active_nodes= stats.peak_active_nodes,
    )


def serialize_frame_stats(stats: FrameStatistics) -> FrameStatisticsResponse:
    return FrameStatisticsResponse(
        active_nodes= stats.active_nodes,
        total_nodes=  stats.total_nodes,
        total_edges=  stats.total_edges,
    )


def serialize_node(node: NodeState) -> ReplayNodeResponse:
    return ReplayNodeResponse(
        id=          node.id,
        content=     node.content,
        memory_type= node.memory_type,
        importance=  node.importance,
        confidence=  node.confidence,
        is_active=   node.is_active,
        created_at=  node.created_at,
    )


def serialize_edge(edge: EdgeState) -> GraphEdgeResponse:
    return GraphEdgeResponse(
        id=             edge.id,
        source_node_id= edge.source_node_id,
        target_node_id= edge.target_node_id,
        label=          edge.label,
    )


def serialize_change(change: HighlightedChange) -> HighlightedChangeResponse:
    return HighlightedChangeResponse(
        memory_id= change.memory_id,
        kind=      change.kind.value,
        before=    change.before,
        after=     change.after,
    )
