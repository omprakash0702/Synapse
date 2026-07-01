"""
Pydantic schemas for Chat and Message.

ChatRequest   — POST /chat request body
MessageResponse — a single message in the conversation
ChatResponse  — the AI reply plus any cognition events triggered
                (events list is empty until the Cognition Engine is wired up)
"""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: uuid.UUID
    content: str = Field(min_length=1, max_length=10_000)


class MessageResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    role: str   # "user" | "assistant"
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TurnAnalysis(BaseModel):
    """Per-turn summary of what the Cognition Engine + analysis layer detected."""
    new_memories:   int   = 0   # MEMORY_CREATED events this turn
    contradictions: int   = 0   # MEMORY_CONFLICT (user contradicted stored memory)
    forgotten:      int   = 0   # MEMORY_FORGOTTEN events this turn
    overexplaining: bool  = False
    overexp_score:  float = 0.0  # 0.0-1.0 verbosity score from scanner


class ChatResponse(BaseModel):
    user_message: MessageResponse
    assistant_message: MessageResponse
    new_events: list[uuid.UUID] = []
    turn_analysis: TurnAnalysis = TurnAnalysis()
