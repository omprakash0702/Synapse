"""
Events route — GET /events/{session_id}
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_current_user
from app.db.dynamodb import DynamoTable, get_table
from app.models.user import User
from app.schemas.event import TimelineResponse
from app.services.replay_service import ReplayService
from app.services.session_service import SessionService

router = APIRouter()


@router.get("/{session_id}", response_model=TimelineResponse)
async def get_events(
    session_id: uuid.UUID,
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> TimelineResponse:
    session = await SessionService(table).get_for_user(session_id, current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    return await ReplayService(table).get_timeline(session_id)
