"""
MemoryEvent domain model — plain Python dataclass.

Immutable record of a single cognition event.
Events are append-only — never updated or deleted.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any


@dataclass
class MemoryEvent:
    session_id: uuid.UUID = field(default_factory=uuid.uuid4)
    event_type: str = ""          # one of CognitionEventType values
    step: int = 0                 # sequential step within the session
    memory_node_id: uuid.UUID | None = None
    event_data: dict[str, Any] | None = None
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
