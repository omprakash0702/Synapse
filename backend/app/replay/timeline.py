"""
TimelineBuilder — converts an ordered list of MemoryEvents into human-readable
TimelineItems.

Each item has a natural-language summary describing what happened at that step.
The builder is a pure function: no I/O, no side effects.

Summaries are intentionally brief (< 120 chars) so they fit in a UI chip.
"""

import uuid

from app.models.memory_event import MemoryEvent
from app.models.memory_node import MemoryNode
from app.replay.models import TimelineItem

# Maps persistence event type strings to HighlightKind-compatible labels
_EVENT_VERB: dict[str, str] = {
    "MEMORY_CREATED":   "Memory created",
    "MEMORY_UPDATED":   "Memory updated",
    "MEMORY_RETRIEVED": "Memory reinforced",
    "MEMORY_CONFLICT":  "Memory weakened",
    "MEMORY_FORGOTTEN": "Memory forgotten",
    "MEMORY_RESTORED":  "Memory restored",
}


class TimelineBuilder:
    """
    Build the ordered list of TimelineItems from raw MemoryEvents.

    Usage:
        items = TimelineBuilder.build(events, nodes_by_id)
    """

    @staticmethod
    def build(
        events: list[MemoryEvent],
        nodes_by_id: dict[uuid.UUID, MemoryNode],
    ) -> list[TimelineItem]:
        """
        Return a TimelineItem for every event, in step order.
        events must already be sorted ascending by step (EventRepository guarantees this).
        """
        return [
            TimelineBuilder._make_item(event, nodes_by_id)
            for event in events
        ]

    @staticmethod
    def _make_item(
        event: MemoryEvent,
        nodes_by_id: dict[uuid.UUID, MemoryNode],
    ) -> TimelineItem:
        node = nodes_by_id.get(event.memory_node_id) if event.memory_node_id else None
        return TimelineItem(
            step=event.step,
            timestamp=event.created_at,
            event_id=event.id,
            event_type=event.event_type,
            memory_id=event.memory_node_id,
            summary=TimelineBuilder._summarise(event, node),
        )

    @staticmethod
    def _summarise(event: MemoryEvent, node: MemoryNode | None) -> str:
        """Return a short human-readable summary for the event."""
        verb = _EVENT_VERB.get(event.event_type, event.event_type)
        data = event.event_data or {}

        if event.event_type == "MEMORY_CREATED":
            content = (node.content[:60] + "…") if node and len(node.content) > 60 else (node.content if node else "")
            return f"{verb}: \"{content}\""

        if event.event_type == "MEMORY_UPDATED":
            old = data.get("old", "")
            new = data.get("new", "")
            short_old = (old[:40] + "…") if len(old) > 40 else old
            short_new = (new[:40] + "…") if len(new) > 40 else new
            return f"{verb}: \"{short_old}\" → \"{short_new}\""

        if event.event_type == "MEMORY_RETRIEVED":
            new_imp = data.get("new_importance", "")
            new_conf = data.get("new_confidence", "")
            return f"{verb} — importance→{new_imp}, confidence→{new_conf}"

        if event.event_type == "MEMORY_CONFLICT":
            conflict = data.get("conflict_text", "")
            short = (conflict[:50] + "…") if len(conflict) > 50 else conflict
            return f"{verb}: \"{short}\""

        if event.event_type == "MEMORY_FORGOTTEN":
            content = data.get("node_content", node.content[:60] if node else "")
            short = (content[:60] + "…") if len(content) > 60 else content
            return f"{verb}: \"{short}\""

        if event.event_type == "MEMORY_RESTORED":
            content = node.content[:60] if node else ""
            return f"{verb}: \"{content}\""

        # Fallback for unknown event types
        return data.get("reason", verb)
