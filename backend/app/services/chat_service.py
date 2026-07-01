"""
ChatService — handle a user message and produce an AI reply.

Updated flow:
  1. Validate session ownership
  2. Save user message
  3. Call the active LLM provider for a reply
  4. Save assistant message
  5. Run the Cognition Engine pipeline (non-blocking — never raises)
  6. Return (user_msg, assistant_msg, memory_result)

The cognition step is intentionally non-blocking: if the pipeline
fails (LLM rate-limit, DynamoDB timeout, etc.) the chat response
is still returned successfully.  The failure is logged as a warning.
"""

import uuid

from app.cognition.models import MemoryProcessingResult
from app.cognition.pipeline import process_turn as run_cognition
from app.core.logging import get_logger
from app.db.dynamodb import DynamoTable
from app.llm.manager import LLMManager
from app.llm.models import LLMError, LLMMessage
from app.models.enums import MessageRole
from app.models.message import Message
from app.repositories.message_repo import MessageRepository
from app.repositories.session_repo import SessionRepository

logger = get_logger(__name__)

# Number of recent turns to include as LLM context (each turn = user + assistant)
_CONTEXT_TURNS = 20


class ChatService:
    def __init__(self, table: DynamoTable, llm_manager: LLMManager) -> None:
        self.session_repo = SessionRepository(table)
        self.message_repo = MessageRepository(table)
        self._table       = table
        self._llm         = llm_manager

    async def send_message(
        self,
        session_id: uuid.UUID,
        user_id: uuid.UUID,
        content: str,
    ) -> tuple[Message, Message, MemoryProcessingResult]:
        """
        Process one chat turn.

        Returns (user_message, assistant_message, memory_processing_result).
        """
        session = await self.session_repo.get_by_id_for_user(session_id, user_id)
        if not session:
            raise ValueError("Session not found.")

        # ── Load conversation history before saving new message ────────────
        # This gives the LLM (and extractor) context of what was said before.
        history = await self.message_repo.list_by_session(session_id)
        history_messages = [
            LLMMessage(role=msg.role, content=msg.content)
            for msg in history[-(_CONTEXT_TURNS * 2):]   # last N turns
        ]

        # ── Save user message ──────────────────────────────────────────────
        user_msg = await self.message_repo.save(
            Message(session_id=session_id, role=MessageRole.USER, content=content)
        )

        # ── Call LLM with full conversation context ────────────────────────
        assistant_content = await self._generate_reply(history_messages, content)

        # ── Save assistant message ─────────────────────────────────────────
        assistant_msg = await self.message_repo.save(
            Message(
                session_id=session_id,
                role=MessageRole.ASSISTANT,
                content=assistant_content,
            )
        )

        # ── Run Cognition Engine (non-blocking) ────────────────────────────
        memory_result = await self._run_cognition_safe(
            user_message=content,
            assistant_response=assistant_content,
            session_id=session_id,
            source_message_id=user_msg.id,
            history_messages=history_messages,
        )

        logger.info(
            f"Chat turn: session={session_id} "
            f"events={len(memory_result.events)} "
            f"new_nodes={memory_result.stats.created_count}"
        )
        return user_msg, assistant_msg, memory_result

    # ── Private helpers ───────────────────────────────────────────────────

    async def _generate_reply(
        self, history: list[LLMMessage], new_content: str
    ) -> str:
        """
        Call the LLM with full conversation context.

        Tries the configured provider first, then falls through the other
        loaded providers (e.g. Groq -> Gemini -> OpenAI) if one errors —
        a single rate limit or outage shouldn't take chat down entirely.
        """
        messages = history + [LLMMessage(role="user", content=new_content)]
        last_error: LLMError | None = None
        for provider in self._llm.provider_chain():
            try:
                response = await provider.generate_response(messages)
                return response.content
            except LLMError as e:
                last_error = e
                logger.warning(f"LLM provider '{provider.provider_name}' failed — trying next: {e}")

        logger.warning(f"All LLM providers failed — returning placeholder: {last_error}")
        return "[LLM unavailable — please try again]"

    async def _run_cognition_safe(
        self,
        user_message: str,
        assistant_response: str,
        session_id: uuid.UUID,
        source_message_id: uuid.UUID,
        history_messages: list[LLMMessage],
    ) -> MemoryProcessingResult:
        """Run the cognition pipeline; return an empty result on any failure."""
        try:
            return await run_cognition(
                user_message=user_message,
                assistant_response=assistant_response,
                session_id=session_id,
                source_message_id=source_message_id,
                table=self._table,
                llm_manager=self._llm,
                history_messages=history_messages,
            )
        except Exception as e:
            logger.warning(f"Cognition pipeline failed — events skipped: {e}", exc_info=True)
            return MemoryProcessingResult(session_id=session_id)
