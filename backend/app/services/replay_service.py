"""
ReplayService — bridge between the API routes and the Replay Engine.

Two public methods:
  get_replay(session_id)  — full replay: frames + timeline + statistics
                            used by GET /timeline/{session_id}
  get_timeline(session_id) — raw event list
                             used by GET /events/{session_id}

The service never duplicates business logic — it delegates to the engine
and the event repository.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.replay.engine import make_engine
from app.replay.serializer import serialize_result
from app.repositories.event_repo import EventRepository
from app.schemas.event import MemoryEventResponse, ReplayResponse, TimelineResponse


class ReplayService:
    def __init__(self, table: DynamoTable) -> None:
        self._table      = table
        self._event_repo = EventRepository(table)

    async def get_replay(self, session_id: uuid.UUID) -> ReplayResponse:
        """
        Run the full replay pipeline and return the API response.
        Used by GET /timeline/{session_id}.
        """
        engine = make_engine(self._table)
        result = await engine.replay_session(session_id)
        return serialize_result(result)

    async def get_timeline(self, session_id: uuid.UUID) -> TimelineResponse:
        """
        Return the raw MemoryEvent list for this session.
        Used by GET /events/{session_id}.
        """
        events = await self._event_repo.list_by_session(session_id)
        return TimelineResponse(
            session_id=  session_id,
            total_steps= len(events),
            events=      [MemoryEventResponse.model_validate(e) for e in events],
        )
