"""
CognitionEngine — orchestrates the full memory pipeline for one conversation turn.

Responsibilities
────────────────
1. Load all existing memory nodes for the session (one DB call)
2. Guard against short conversations (no extraction)
3. Call MemoryExtractor → raw candidate strings
4. Call MemoryClassifier → typed, scored ExtractedMemory objects
5. Compare each candidate against existing nodes:
     similarity ≥ 0.70 → REINFORCED (same fact, bump scores)
     0.35 ≤ sim < 0.70 → UPDATED    (fact evolved, update content)
     contradiction     → WEAKENED   (MEMORY_CONFLICT event)
     no match          → CREATED    (brand new node)
6. Detect potentially forgotten nodes (existing nodes not mentioned
   in this turn, session age ≥ 5 events)
7. Persist new/changed MemoryNodes and MemoryEvents via the repositories

Nothing in this file does I/O directly — all persistence goes through
the repository interfaces passed at construction time.

Event type mapping (cognition layer → persistence layer):
  CognitionEventKind.CREATED    → CognitionEventType.MEMORY_CREATED
  CognitionEventKind.UPDATED    → CognitionEventType.MEMORY_UPDATED
  CognitionEventKind.REINFORCED → CognitionEventType.MEMORY_RETRIEVED
  CognitionEventKind.WEAKENED   → CognitionEventType.MEMORY_CONFLICT
  CognitionEventKind.FORGOTTEN  → CognitionEventType.MEMORY_FORGOTTEN
"""

import time
import uuid
from datetime import datetime, timezone

from app.cognition.classifier import MemoryClassifier
from app.cognition.detector import detect_forgotten
from app.cognition.extractor import MemoryExtractor
from app.cognition.models import (
    CognitionEventKind,
    ExtractedMemory,
    MemoryCognitionEvent,
    MemoryProcessingResult,
    MemoryType,
    ProcessingStats,
)
from app.cognition import rules
from app.core.logging import get_logger
from app.llm.models import LLMMessage
from app.models.enums import CognitionEventType
from app.models.memory_event import MemoryEvent
from app.models.memory_node import MemoryNode
from app.repositories.event_repo import EventRepository
from app.repositories.memory_repo import GraphEdgeRepository, MemoryNodeRepository

logger = get_logger(__name__)

# Similarity thresholds
_SAME_MEMORY_THRESHOLD = 0.70    # ≥ this → REINFORCED
_RELATED_THRESHOLD     = 0.35    # ≥ this → UPDATED

# A node not referenced after this many session steps is eligible for FORGOTTEN
_FORGOTTEN_AFTER_STEPS = 3

# Map cognition event kinds to the persistence enum
_KIND_TO_PERSISTENCE: dict[CognitionEventKind, str] = {
    CognitionEventKind.CREATED:    CognitionEventType.MEMORY_CREATED,
    CognitionEventKind.UPDATED:    CognitionEventType.MEMORY_UPDATED,
    CognitionEventKind.REINFORCED: CognitionEventType.MEMORY_RETRIEVED,
    CognitionEventKind.WEAKENED:   CognitionEventType.MEMORY_CONFLICT,
    CognitionEventKind.FORGOTTEN:  CognitionEventType.MEMORY_FORGOTTEN,
}


class CognitionEngine:
    """
    Stateless orchestrator — safe to create per-request.
    Receives pre-built repository instances and a MemoryClassifier.
    """

    def __init__(
        self,
        node_repo: MemoryNodeRepository,
        edge_repo: GraphEdgeRepository,
        event_repo: EventRepository,
        classifier: MemoryClassifier | None = None,
    ) -> None:
        self._nodes    = node_repo
        self._edges    = edge_repo
        self._events   = event_repo
        self._classifier = classifier or MemoryClassifier()

    # ── Public entry point ────────────────────────────────────────────────

    async def process_turn(
        self,
        user_message: str,
        assistant_response: str,
        session_id: uuid.UUID,
        source_message_id: uuid.UUID,
        extractor: MemoryExtractor,
        history_messages: list[LLMMessage] | None = None,
    ) -> MemoryProcessingResult:
        """
        Full pipeline for one conversation turn.
        Returns a MemoryProcessingResult; never raises.
        """
        started = time.monotonic()
        result = MemoryProcessingResult(session_id=session_id)

        # ── Guard: too short to extract anything useful ────────────────────
        if rules.is_short_conversation(user_message, assistant_response):
            logger.debug(f"[{session_id}] Turn too short — skipping extraction.")
            result.stats.processing_ms = _elapsed_ms(started)
            return result

        # ── Step 1: load existing node state for this session ─────────────
        existing_nodes: list[MemoryNode] = await self._nodes.list_by_session(session_id)
        existing_texts: list[str] = [n.content for n in existing_nodes]
        step = await self._events.next_step(session_id)

        # ── Step 2: extract candidates from LLM ──────────────────────────
        raw_candidates = await extractor.extract(
            user_message=user_message,
            assistant_response=assistant_response,
            source_message_id=source_message_id,
            history_messages=history_messages or [],
        )
        logger.debug(f"[{session_id}] Extractor: {len(raw_candidates)} raw candidates")

        # ── Step 3: classify candidates → ExtractedMemory ────────────────
        classified, skipped = self._classifier.classify_all(
            candidates=raw_candidates,
            existing_texts=existing_texts,
            source_message_id=source_message_id,
        )
        result.skipped_count = skipped
        result.stats.extracted_count = len(classified)

        # ── Step 4: match each candidate against existing nodes ───────────
        cognition_events: list[MemoryCognitionEvent] = []
        referenced_node_ids: set[uuid.UUID] = set()

        for memory in classified:
            event, node = await self._process_candidate(
                memory=memory,
                existing_nodes=existing_nodes,
                session_id=session_id,
            )
            cognition_events.append(event)
            referenced_node_ids.add(node.id)

            # Track in result
            if event.event_type == CognitionEventKind.CREATED:
                result.new_memories.append(memory)
                result.stats.created_count += 1
            elif event.event_type == CognitionEventKind.UPDATED:
                result.updated_memories.append(memory)
                result.stats.updated_count += 1
            elif event.event_type == CognitionEventKind.REINFORCED:
                result.stats.reinforced_count += 1
            elif event.event_type == CognitionEventKind.WEAKENED:
                result.stats.weakened_count += 1

        # ── Step 5: detect forgotten nodes ────────────────────────────────
        if step >= _FORGOTTEN_AFTER_STEPS:
            forgotten_events = detect_forgotten(
                existing_nodes=existing_nodes,
                referenced_ids=referenced_node_ids,
                session_id=session_id,
            )
            cognition_events.extend(forgotten_events)
            result.stats.forgotten_count = len(forgotten_events)

        # ── Step 6: persist all events ────────────────────────────────────
        for cog_event in cognition_events:
            persistence_event = _to_persistence_event(cog_event, step)
            await self._events.save(persistence_event)
            step += 1

        result.events = cognition_events
        result.stats.processing_ms = _elapsed_ms(started)

        logger.info(
            f"[{session_id}] Pipeline: "
            f"{result.stats.created_count} created, "
            f"{result.stats.updated_count} updated, "
            f"{result.stats.reinforced_count} reinforced, "
            f"{result.stats.weakened_count} weakened, "
            f"{result.stats.forgotten_count} forgotten "
            f"({result.stats.processing_ms:.0f}ms)"
        )
        return result

    # ── Per-candidate logic ───────────────────────────────────────────────

    async def _process_candidate(
        self,
        memory: ExtractedMemory,
        existing_nodes: list[MemoryNode],
        session_id: uuid.UUID,
    ) -> tuple[MemoryCognitionEvent, MemoryNode]:
        """
        Match one extracted memory against existing nodes and produce
        the appropriate event + persisted node.
        """
        best_match, best_sim = _best_match(memory.text, existing_nodes)

        if best_match and best_sim >= _SAME_MEMORY_THRESHOLD:
            # Check contradiction first
            if rules.is_contradiction(best_match.content, memory.text):
                return await self._handle_weakened(memory, best_match, session_id)
            else:
                return await self._handle_reinforced(memory, best_match, session_id)

        if best_match and best_sim >= _RELATED_THRESHOLD:
            if rules.is_contradiction(best_match.content, memory.text):
                return await self._handle_weakened(memory, best_match, session_id)
            return await self._handle_updated(memory, best_match, session_id)

        return await self._handle_created(memory, session_id)

    async def _handle_created(
        self, memory: ExtractedMemory, session_id: uuid.UUID
    ) -> tuple[MemoryCognitionEvent, MemoryNode]:
        node = MemoryNode(
            id=                memory.id,
            session_id=        session_id,
            content=           memory.text,
            memory_type=       memory.type.value,
            importance=        memory.importance,
            confidence=        memory.confidence,
            source_message_id= memory.source_message_id,
        )
        await self._nodes.save(node)
        event = MemoryCognitionEvent(
            event_id=   memory.id,          # event shares memory UUID for traceability
            session_id= session_id,
            memory_id=  node.id,
            event_type= CognitionEventKind.CREATED,
            reason=     "New fact extracted from conversation.",
            metadata={  "type": memory.type.value, "importance": memory.importance },
        )
        return event, node

    async def _handle_reinforced(
        self,
        memory: ExtractedMemory,
        existing: MemoryNode,
        session_id: uuid.UUID,
    ) -> tuple[MemoryCognitionEvent, MemoryNode]:
        try:
            memory_type = MemoryType(existing.memory_type)
        except ValueError:
            memory_type = MemoryType.FACT
        new_importance, new_confidence = rules.adjust_for_repetition(
            existing.importance, existing.confidence, memory_type
        )
        # Promote to LONG_TERM if repeated enough times and confidence is high
        new_type = existing.memory_type
        if new_confidence >= 0.85 and memory_type == MemoryType.FACT:
            new_type = MemoryType.LONG_TERM.value

        existing.importance      = new_importance
        existing.confidence      = new_confidence
        existing.memory_type     = new_type
        existing.last_updated_at = datetime.now(timezone.utc)
        existing.access_count    = (existing.access_count or 0) + 1
        existing.retention_score = min(1.0, (existing.retention_score or 0.5) + 0.1)
        await self._nodes.save(existing)

        event = MemoryCognitionEvent(
            event_id=   uuid.uuid4(),
            session_id= session_id,
            memory_id=  existing.id,
            event_type= CognitionEventKind.REINFORCED,
            reason=     "Fact seen again — importance and confidence increased.",
            metadata={  "new_importance": new_importance, "new_confidence": new_confidence },
        )
        return event, existing

    async def _handle_updated(
        self,
        memory: ExtractedMemory,
        existing: MemoryNode,
        session_id: uuid.UUID,
    ) -> tuple[MemoryCognitionEvent, MemoryNode]:
        old_content = existing.content
        existing.content         = memory.text
        existing.memory_type     = memory.type.value
        existing.importance      = max(existing.importance, memory.importance)
        existing.confidence      = max(existing.confidence, memory.confidence)
        existing.last_updated_at = datetime.now(timezone.utc)
        await self._nodes.save(existing)

        event = MemoryCognitionEvent(
            event_id=   uuid.uuid4(),
            session_id= session_id,
            memory_id=  existing.id,
            event_type= CognitionEventKind.UPDATED,
            reason=     "Fact evolved — content updated to latest version.",
            metadata={  "old": old_content, "new": memory.text },
        )
        return event, existing

    async def _handle_weakened(
        self,
        memory: ExtractedMemory,
        existing: MemoryNode,
        session_id: uuid.UUID,
    ) -> tuple[MemoryCognitionEvent, MemoryNode]:
        existing.importance      = max(0, existing.importance - 15)
        existing.confidence      = max(0.0, existing.confidence - 0.15)
        existing.last_updated_at = datetime.now(timezone.utc)
        await self._nodes.save(existing)

        event = MemoryCognitionEvent(
            event_id=   uuid.uuid4(),
            session_id= session_id,
            memory_id=  existing.id,
            event_type= CognitionEventKind.WEAKENED,
            reason=     "Contradiction detected — importance and confidence reduced.",
            metadata={  "conflict_text": memory.text, "existing_text": existing.content },
        )
        return event, existing

# ── Private helpers ───────────────────────────────────────────────────────

def _best_match(
    text: str, nodes: list[MemoryNode]
) -> tuple[MemoryNode | None, float]:
    """Return the existing node with the highest Jaccard similarity, or (None, 0)."""
    best: MemoryNode | None = None
    best_sim = 0.0
    for node in nodes:
        sim = rules.text_similarity(text, node.content)
        if sim > best_sim:
            best_sim = sim
            best = node
    return best, best_sim


def _to_persistence_event(
    cog: MemoryCognitionEvent, step: int
) -> MemoryEvent:
    """Map a CognitionEventKind → CognitionEventType and build a MemoryEvent."""
    return MemoryEvent(
        id=             cog.event_id,
        session_id=     cog.session_id,
        event_type=     _KIND_TO_PERSISTENCE.get(cog.event_type, CognitionEventType.MEMORY_CREATED),
        step=           step,
        memory_node_id= cog.memory_id,
        event_data=     {"reason": cog.reason, **cog.metadata},
        created_at=     cog.timestamp,
    )


def _elapsed_ms(started: float) -> float:
    return (time.monotonic() - started) * 1000
