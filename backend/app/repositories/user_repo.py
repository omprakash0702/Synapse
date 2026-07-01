"""
UserRepository — DynamoDB operations for User items.

Key design:
  PK = "USER#<user_id>"
  SK = "USER#<user_id>"
  email attribute is also stored at the item level so the
  email-index GSI can resolve it for login lookups.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.models.user import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    # ── Serialization ─────────────────────────────────────────────────────

    def _to_item(self, user: User) -> dict:
        sid = self._sid(user.id)
        return {
            "PK":              f"USER#{sid}",
            "SK":              f"USER#{sid}",
            "type":            "USER",
            "id":              sid,
            "email":           user.email,    # also the GSI PK for email-index
            "hashed_password": user.hashed_password,
            "created_at":      self._dt_str(user.created_at),
        }

    def _from_item(self, item: dict) -> User:
        return User(
            id=            self._uid(item["id"]),
            email=         item["email"],
            hashed_password=item["hashed_password"],
            created_at=    self._str_dt(item["created_at"]),
        )

    # ── Public methods ────────────────────────────────────────────────────

    async def save(self, user: User) -> User:
        """Insert or overwrite a user item."""
        await self._put(self._to_item(user))
        return user

    async def get_by_id(self, user_id: uuid.UUID) -> User | None:
        sid = self._sid(user_id)
        item = await self._get(f"USER#{sid}", f"USER#{sid}")
        return self._from_item(item) if item else None

    async def get_by_id_str(self, user_id: str) -> User | None:
        """Accepts the UUID string from a JWT subject claim."""
        try:
            uid = uuid.UUID(user_id)
        except ValueError:
            return None
        return await self.get_by_id(uid)

    async def get_by_email(self, email: str) -> User | None:
        """Query the email-index GSI for login."""
        items = await self._query(
            pk=email,
            index_name="email-index",
            pk_attr="email",
        )
        return self._from_item(items[0]) if items else None
