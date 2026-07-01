"""
Message domain model — plain Python dataclass.

Represents one turn in a conversation. role is "user" or "assistant".
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class Message:
    session_id: uuid.UUID = field(default_factory=uuid.uuid4)
    role: str = ""        # "user" | "assistant"
    content: str = ""
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
