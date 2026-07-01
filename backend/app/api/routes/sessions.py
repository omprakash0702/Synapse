"""
Session routes — POST /sessions, GET /sessions, GET /sessions/{id},
                 GET /sessions/{id}/messages
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.dependencies import get_current_user
from app.db.dynamodb import DynamoTable, get_table
from app.models.user import User
from app.repositories.message_repo import MessageRepository
from app.schemas.message import MessageResponse
from app.schemas.session import SessionCreate, SessionListResponse, SessionResponse
from app.services.session_service import SessionService

router = APIRouter()


@router.post("", response_model=SessionResponse, status_code=201)
async def create_session(
    body: SessionCreate,
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> SessionResponse:
    session = await SessionService(table).create(current_user.id, body)
    return SessionResponse.model_validate(session)


@router.get("", response_model=SessionListResponse)
async def list_sessions(
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> SessionListResponse:
    sessions = await SessionService(table).list_for_user(current_user.id)
    return SessionListResponse(
        sessions=[SessionResponse.model_validate(s) for s in sessions],
        total=len(sessions),
    )


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: uuid.UUID,
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> SessionResponse:
    session = await SessionService(table).get_for_user(session_id, current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    return SessionResponse.model_validate(session)


@router.get("/{session_id}/messages", response_model=list[MessageResponse])
async def get_session_messages(
    session_id: uuid.UUID,
    table: DynamoTable = Depends(get_table),
    current_user: User = Depends(get_current_user),
) -> list[MessageResponse]:
    session = await SessionService(table).get_for_user(session_id, current_user.id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")
    messages = await MessageRepository(table).list_by_session(session_id)
    return [MessageResponse.model_validate(m) for m in messages]
