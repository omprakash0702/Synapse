"""
SessionService — create and retrieve conversation sessions.
"""

import uuid

from app.core.logging import get_logger
from app.db.dynamodb import DynamoTable
from app.models.session import Session
from app.repositories.session_repo import SessionRepository
from app.schemas.session import SessionCreate

logger = get_logger(__name__)


class SessionService:
    def __init__(self, table: DynamoTable) -> None:
        self.repo = SessionRepository(table)

    async def create(self, user_id: uuid.UUID, data: SessionCreate) -> Session:
        session = Session(user_id=user_id, title=data.title)
        saved = await self.repo.save(session)
        logger.info(f"Session created: {saved.id} for user {user_id}")
        return saved

    async def list_for_user(self, user_id: uuid.UUID) -> list[Session]:
        return await self.repo.list_by_user(user_id)

    async def get_for_user(
        self, session_id: uuid.UUID, user_id: uuid.UUID
    ) -> Session | None:
        return await self.repo.get_by_id_for_user(session_id, user_id)
