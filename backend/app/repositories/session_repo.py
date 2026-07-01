"""
SessionRepository — DynamoDB operations for Session items.

Key design:
  PK = "SESSION#<session_id>"
  SK = "SESSION#<session_id>"

  GSI user-sessions-index:
    GSI_PK = "USER#<user_id>"
    GSI_SK = <created_at ISO string>   — sorts sessions chronologically
"""

import uuid
from datetime import timezone

from app.db.dynamodb import DynamoTable
from app.models.session import Session
from app.repositories.base import BaseRepository


class SessionRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    # ── Serialization ─────────────────────────────────────────────────────

    def _to_item(self, session: Session) -> dict:
        sid   = self._sid(session.id)
        uid   = self._sid(session.user_id)
        c_at  = self._dt_str(session.created_at)
        return {
            "PK":         f"SESSION#{sid}",
            "SK":         f"SESSION#{sid}",
            "type":       "SESSION",
            "id":         sid,
            "user_id":    uid,
            "title":      session.title,
            "created_at": c_at,
            "updated_at": self._dt_str(session.updated_at),
            # GSI attributes for user-sessions-index
            "GSI_PK":     f"USER#{uid}",
            "GSI_SK":     c_at,
        }

    def _from_item(self, item: dict) -> Session:
        return Session(
            id=         self._uid(item["id"]),
            user_id=    self._uid(item["user_id"]),
            title=      item["title"],
            created_at= self._str_dt(item["created_at"]),
            updated_at= self._str_dt(item["updated_at"]),
        )

    # ── Public methods ────────────────────────────────────────────────────

    async def save(self, session: Session) -> Session:
        await self._put(self._to_item(session))
        return session

    async def get_by_id(self, session_id: uuid.UUID) -> Session | None:
        sid = self._sid(session_id)
        item = await self._get(f"SESSION#{sid}", f"SESSION#{sid}")
        return self._from_item(item) if item else None

    async def get_by_id_for_user(
        self, session_id: uuid.UUID, user_id: uuid.UUID
    ) -> Session | None:
        """Return session only if it belongs to the given user."""
        session = await self.get_by_id(session_id)
        if session and session.user_id == user_id:
            return session
        return None

    async def list_by_user(self, user_id: uuid.UUID) -> list[Session]:
        """Return all sessions for a user, newest first."""
        uid = self._sid(user_id)
        items = await self._query(
            pk=f"USER#{uid}",
            index_name="user-sessions-index",
            pk_attr="GSI_PK",
            sk_attr="GSI_SK",
            scan_index_forward=False,   # newest first
        )
        return [self._from_item(i) for i in items]
