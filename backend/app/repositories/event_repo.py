"""
EventRepository — DynamoDB operations for MemoryEvent items.

Key design:
  PK = "SESSION#<session_id>"
  SK = "EVENT#<step_zero_padded_10_digits>"   e.g. "EVENT#0000000001"

Zero-padding ensures DynamoDB's lexicographic sort equals numeric sort,
so querying with ScanIndexForward=True returns events in step order
without any client-side sorting.

Events are append-only — there is no update or delete method.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.models.memory_event import MemoryEvent
from app.repositories.base import BaseRepository


class EventRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    # ── Serialization ─────────────────────────────────────────────────────

    def _to_item(self, event: MemoryEvent) -> dict:
        sid = self._sid(event.session_id)
        item: dict = {
            "PK":         f"SESSION#{sid}",
            "SK":         self._step_key(event.step),
            "type":       "MEMORY_EVENT",
            "id":         self._sid(event.id),
            "session_id": sid,
            "event_type": event.event_type,
            "step":       event.step,
            "created_at": self._dt_str(event.created_at),
        }
        if event.memory_node_id is not None:
            item["memory_node_id"] = self._sid(event.memory_node_id)
        if event.event_data is not None:
            item["event_data"] = event.event_data
        return item

    def _from_item(self, item: dict) -> MemoryEvent:
        node_id_str = item.get("memory_node_id")
        return MemoryEvent(
            id=             self._uid(item["id"]),
            session_id=     self._uid(item["session_id"]),
            event_type=     item["event_type"],
            step=           self._int(item["step"]),
            memory_node_id= self._uid(node_id_str) if node_id_str else None,
            event_data=     item.get("event_data"),
            created_at=     self._str_dt(item["created_at"]),
        )

    # ── Public methods ────────────────────────────────────────────────────

    async def save(self, event: MemoryEvent) -> MemoryEvent:
        """Append a new event. Never call this to update an existing event."""
        await self._put(self._to_item(event))
        return event

    async def list_by_session(self, session_id: uuid.UUID) -> list[MemoryEvent]:
        """Return all events in step order (ascending)."""
        sid = self._sid(session_id)
        items = await self._query(
            pk=f"SESSION#{sid}",
            sk_prefix="EVENT#",
            scan_index_forward=True,
        )
        return [self._from_item(i) for i in items]

    async def next_step(self, session_id: uuid.UUID) -> int:
        """
        Return the next available step number for this session.

        Queries the last EVENT item (ScanIndexForward=False, limit 1)
        and increments by 1.
        """
        sid = self._sid(session_id)
        from boto3.dynamodb.conditions import Key
        response = await self.table.query(
            KeyConditionExpression=(
                Key("PK").eq(f"SESSION#{sid}") & Key("SK").begins_with("EVENT#")
            ),
            ScanIndexForward=False,
            Limit=1,
        )
        items = response.get("Items", [])
        if not items:
            return 1
        return self._int(items[0]["step"]) + 1
