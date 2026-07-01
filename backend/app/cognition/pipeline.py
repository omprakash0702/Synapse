"""
process_turn() — the single public function called by ChatService.

This module is the composition root: it wires all pipeline dependencies
and runs them in the right order. Three things happen per conversation turn:

1. Core Cognition  — extract + classify + match memories → persist events
2. Hallucination Judge (JUDGE role / Gemini) — evaluate response vs memories
3. Overexplanation Scanner (SCANNER role / Groq) — flag verbose/hedging replies

Steps 2 and 3 run in parallel with each other (asyncio.gather), and both
run AFTER step 1 so they have the post-turn memory state to work from.
Neither step can block the chat response — failures are logged + ignored.

All business logic lives in engine.py, judge.py, overexplanation.py and their
collaborators. Keeping composition here keeps each component independently
testable.
"""

import asyncio
import uuid

from app.cognition.classifier import MemoryClassifier
from app.cognition.engine import CognitionEngine
from app.cognition.extractor import MemoryExtractor
from app.cognition.judge import JudgeService
from app.cognition.models import MemoryProcessingResult
from app.cognition.overexplanation import OverexplanationDetector
from app.core.logging import get_logger
from app.db.dynamodb import DynamoTable
from app.llm.manager import LLMManager
from app.models.enums import CognitionEventType
from app.models.memory_event import MemoryEvent
from app.repositories.event_repo import EventRepository
from app.repositories.memory_repo import GraphEdgeRepository, MemoryNodeRepository

logger = get_logger(__name__)


async def process_turn(
    user_message: str,
    assistant_response: str,
    session_id: uuid.UUID,
    source_message_id: uuid.UUID,
    table: DynamoTable,
    llm_manager: LLMManager,
    history_messages: "list | None" = None,
) -> MemoryProcessingResult:
    """
    Run the full cognition + analysis pipeline for one conversation turn.

    Returns a MemoryProcessingResult; never raises — analysis failures are
    swallowed so the chat response always reaches the user.
    """
    node_repo  = MemoryNodeRepository(table)
    edge_repo  = GraphEdgeRepository(table)
    event_repo = EventRepository(table)

    # ── Load existing nodes once — shared by engine + analysis layer ───────
    existing_nodes = await node_repo.list_by_session(session_id)

    # ── Step 1: core cognition pipeline ────────────────────────────────────
    extractor = MemoryExtractor(llm_manager)
    engine    = CognitionEngine(
        node_repo=node_repo,
        edge_repo=edge_repo,
        event_repo=event_repo,
        classifier=MemoryClassifier(),
    )
    result = await engine.process_turn(
        user_message=user_message,
        assistant_response=assistant_response,
        session_id=session_id,
        source_message_id=source_message_id,
        extractor=extractor,
        history_messages=history_messages or [],
    )

    # ── Steps 2 + 3: analysis layer (parallel, non-blocking) ───────────────
    judge_service = JudgeService(llm_manager)
    overexp       = OverexplanationDetector(llm_manager)

    try:
        judge_result, overexp_result = await asyncio.gather(
            judge_service.evaluate(user_message, assistant_response, existing_nodes, session_id),
            overexp.scan(user_message, assistant_response, existing_nodes),
            return_exceptions=True,
        )
    except Exception as e:
        logger.warning(f"[{session_id}] Analysis layer gather failed: {e}")
        judge_result = None
        overexp_result = None

    # ── Persist hallucination event if detected ─────────────────────────────
    if judge_result and not isinstance(judge_result, Exception) and judge_result.is_hallucination:
        try:
            step = await event_repo.next_step(session_id)
            await event_repo.save(MemoryEvent(
                session_id=     session_id,
                event_type=     CognitionEventType.HALLUCINATION_DETECTED,
                step=           step,
                memory_node_id= source_message_id,  # link to the message that triggered it
                event_data={
                    "hallucination_type": judge_result.hallucination_type,
                    "evidence":           judge_result.evidence,
                    "affected_memories":  judge_result.affected_memories,
                    "judge_provider":     judge_result.judge_provider,
                    "user_message":       user_message[:200],
                    "response_excerpt":   assistant_response[:200],
                },
            ))
            logger.info(
                f"[{session_id}] Hallucination detected: "
                f"{judge_result.hallucination_type} — {judge_result.evidence[:80]}"
            )
        except Exception as e:
            logger.warning(f"[{session_id}] Failed to persist hallucination event: {e}")

    # ── Persist overexplanation event if flagged ────────────────────────────
    if overexp_result and not isinstance(overexp_result, Exception) and overexp_result.is_flagged:
        try:
            step = await event_repo.next_step(session_id)
            await event_repo.save(MemoryEvent(
                session_id=     session_id,
                event_type=     CognitionEventType.OVEREXPLANATION_FLAGGED,
                step=           step,
                memory_node_id= source_message_id,
                event_data={
                    "score":            overexp_result.score,
                    "flags":            overexp_result.flags,
                    "reason":           overexp_result.reason,
                    "scanner_provider": overexp_result.scanner_provider,
                    "word_count":       overexp_result.word_count,
                    "user_message":     user_message[:200],
                    "response_excerpt": assistant_response[:300],
                },
            ))
            logger.info(
                f"[{session_id}] Overexplanation flagged: "
                f"score={overexp_result.score:.2f} flags={overexp_result.flags}"
            )
        except Exception as e:
            logger.warning(f"[{session_id}] Failed to persist overexplanation event: {e}")

    # ── Attach analysis summary to result for caller (ChatService) ──────────
    if overexp_result and not isinstance(overexp_result, Exception):
        result.overexp_flagged = overexp_result.is_flagged
        result.overexp_score   = overexp_result.score

    return result
