"""
Timeline route — GET /timeline/{session_id}

Returns the complete replay payload for a session:
  - frames: one snapshot per cognition step
  - timeline: human-readable event list
  - statistics: session-level aggregates
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_current_user
from app.db.dynamodb import DynamoTable, get_table
from app.models.user import User
from app.schemas.event import ReplayResponse
from app.services.replay_service import ReplayService
from app.services.session_service import SessionService

router = APIRouter()


@router.get("/{session_id}", response_model=ReplayResponse)
async def get_timeline(
    session_id: uuid.UUID,
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> ReplayResponse:
    session = await SessionService(table).get_for_user(session_id, current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    return await ReplayService(table).get_replay(session_id)
