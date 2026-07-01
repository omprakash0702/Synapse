"""
Chat route — POST /api/v1/chat

Injects both the DynamoDB table and the LLM manager so ChatService
can call the LLM and run the Cognition Engine in the same request.
"""

from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_current_user
from app.db.dynamodb import DynamoTable, get_table
from app.llm.manager import LLMManager, get_llm_manager
from app.models.user import User
from app.schemas.message import ChatRequest, ChatResponse, MessageResponse, TurnAnalysis
from app.services.chat_service import ChatService

router = APIRouter()


@router.post("", response_model=ChatResponse)
async def send_message(
    body: ChatRequest,
    table: DynamoTable = Depends(get_table),
    manager: LLMManager = Depends(get_llm_manager),
    current_user: User = Depends(get_current_user),
) -> ChatResponse:
    try:
        user_msg, assistant_msg, memory_result = await ChatService(
            table=table, llm_manager=manager
        ).send_message(
            session_id=body.session_id,
            user_id=current_user.id,
            content=body.content,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    event_ids = [evt.event_id for evt in memory_result.events]

    return ChatResponse(
        user_message=    MessageResponse.model_validate(user_msg),
        assistant_message=MessageResponse.model_validate(assistant_msg),
        new_events=      event_ids,
        turn_analysis=   TurnAnalysis(
            new_memories=   memory_result.stats.created_count,
            contradictions= memory_result.stats.weakened_count,
            forgotten=      memory_result.stats.forgotten_count,
            overexplaining= memory_result.overexp_flagged,
            overexp_score=  memory_result.overexp_score,
        ),
    )
