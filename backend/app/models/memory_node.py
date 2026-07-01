"""
MemoryNode domain model — plain Python dataclass.

Represents a single piece of information the AI has "remembered".
Nodes accumulate events over time; they are never deleted.

Fields added for the Cognition Engine:
  memory_type       — classified type (FACT, PREFERENCE, GOAL, etc.)
  importance        — 0-100 score, increases with repetition
  confidence        — 0.0-1.0, increases for confirmed facts
  source_message_id — the user message that first created this node
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class MemoryNode:
    session_id: uuid.UUID = field(default_factory=uuid.uuid4)
    content: str = ""
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    last_updated_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    # Cognition Engine fields (have defaults so old DynamoDB items still load)
    memory_type: str = "FACT"
    importance: int = 50
    confidence: float = 0.7
    source_message_id: uuid.UUID | None = None
    # Retention tracking (used by forgetting curve + analysis layer)
    access_count: int = 0           # how many times this node was reinforced
    retention_score: float = 1.0    # 1.0 = fully retained, decays toward 0.0
