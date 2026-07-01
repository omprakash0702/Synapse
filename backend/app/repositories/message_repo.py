"""
MessageRepository — DynamoDB operations for Message items.

Key design:
  PK = "SESSION#<session_id>"
  SK = "MSG#<created_at_iso>#<message_id>"

The created_at timestamp in the SK keeps messages sorted
chronologically without a secondary index.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.models.message import Message
from app.repositories.base import BaseRepository


class MessageRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    # ── Serialization ─────────────────────────────────────────────────────

    def _to_item(self, msg: Message) -> dict:
        sid  = self._sid(msg.session_id)
        c_at = self._dt_str(msg.created_at)
        return {
            "PK":         f"SESSION#{sid}",
            "SK":         f"MSG#{c_at}#{self._sid(msg.id)}",
            "type":       "MESSAGE",
            "id":         self._sid(msg.id),
            "session_id": sid,
            "role":       msg.role,
            "content":    msg.content,
            "created_at": c_at,
        }

    def _from_item(self, item: dict) -> Message:
        return Message(
            id=         self._uid(item["id"]),
            session_id= self._uid(item["session_id"]),
            role=       item["role"],
            content=    item["content"],
            created_at= self._str_dt(item["created_at"]),
        )

    # ── Public methods ────────────────────────────────────────────────────

    async def save(self, msg: Message) -> Message:
        await self._put(self._to_item(msg))
        return msg

    async def list_by_session(self, session_id: uuid.UUID) -> list[Message]:
        """Return all messages in chronological order (SK sort does this)."""
        sid = self._sid(session_id)
        items = await self._query(pk=f"SESSION#{sid}", sk_prefix="MSG#")
        return [self._from_item(i) for i in items]
