"""
Internal Cognition Engine types.

These are NOT persistence models — they live only inside the cognition
pipeline.  The engine converts them into app.models.MemoryNode /
app.models.MemoryEvent before handing off to the repositories.

Separation keeps the cognition layer independently testable and free
from DynamoDB serialisation details.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum


# ── Memory classification ─────────────────────────────────────────────────

class MemoryType(str, Enum):
    """Semantic category assigned to each extracted memory."""
    LONG_TERM  = "LONG_TERM"    # durable facts unlikely to change
    SHORT_TERM = "SHORT_TERM"   # relevant only for this conversation
    EPISODIC   = "EPISODIC"     # past event the user referenced
    FACT       = "FACT"         # objective statement
    PREFERENCE = "PREFERENCE"   # user likes / dislikes / prefers
    GOAL       = "GOAL"         # user wants or is trying to do something
    QUESTION   = "QUESTION"     # user asked something important
    CONTEXT    = "CONTEXT"      # situational background


# ── Cognition-layer event types ───────────────────────────────────────────

class CognitionEventKind(str, Enum):
    """
    Event kinds used *inside* the cognition pipeline.

    The engine maps these to app.models.enums.CognitionEventType
    before persisting:
      CREATED    → MEMORY_CREATED
      UPDATED    → MEMORY_UPDATED
      REINFORCED → MEMORY_RETRIEVED
      WEAKENED   → MEMORY_CONFLICT
      FORGOTTEN  → MEMORY_FORGOTTEN
    """
    CREATED    = "CREATED"
    UPDATED    = "UPDATED"
    REINFORCED = "REINFORCED"
    WEAKENED   = "WEAKENED"
    FORGOTTEN  = "FORGOTTEN"


# ── Extracted memory ──────────────────────────────────────────────────────

@dataclass
class ExtractedMemory:
    """
    One piece of information extracted from a conversation turn.
    Produced by MemoryClassifier; consumed by CognitionEngine.
    """
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    text: str = ""
    type: MemoryType = MemoryType.FACT
    importance: int = 50          # 0-100
    confidence: float = 0.7       # 0.0-1.0
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    source_message_id: uuid.UUID | None = None


# ── Cognition event ───────────────────────────────────────────────────────

@dataclass
class MemoryCognitionEvent:
    """
    One event produced by the engine for a single memory state change.
    Persisted as a MemoryEvent (app.models.memory_event) by the engine.
    """
    event_id:   uuid.UUID         = field(default_factory=uuid.uuid4)
    session_id: uuid.UUID         = field(default_factory=uuid.uuid4)
    memory_id:  uuid.UUID         = field(default_factory=uuid.uuid4)
    event_type: CognitionEventKind = CognitionEventKind.CREATED
    timestamp:  datetime          = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    reason:   str  = ""
    metadata: dict = field(default_factory=dict)


# ── Pipeline output ───────────────────────────────────────────────────────

@dataclass
class ProcessingStats:
    extracted_count:  int   = 0
    created_count:    int   = 0
    updated_count:    int   = 0
    reinforced_count: int   = 0
    weakened_count:   int   = 0
    forgotten_count:  int   = 0
    processing_ms:    float = 0.0


@dataclass
class MemoryProcessingResult:
    """
    Returned by pipeline.process_turn() to the caller (ChatService).

    new_memories     — ExtractedMemory objects that had no prior match
    updated_memories — objects whose existing node was changed
    events           — all CognitionEvents generated this turn (persisted)
    skipped_count    — filler/noise texts that were silently dropped
    stats            — counters for observability
    overexp_flagged  — True if overexplanation detector flagged this response
    overexp_score    — 0.0-1.0 verbosity score from scanner
    """
    session_id:       uuid.UUID             = field(default_factory=uuid.uuid4)
    new_memories:     list[ExtractedMemory] = field(default_factory=list)
    updated_memories: list[ExtractedMemory] = field(default_factory=list)
    events:           list[MemoryCognitionEvent] = field(default_factory=list)
    skipped_count:    int                   = 0
    stats:            ProcessingStats       = field(default_factory=ProcessingStats)
    overexp_flagged:  bool                  = False
    overexp_score:    float                 = 0.0
