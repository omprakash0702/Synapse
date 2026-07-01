"""
Session domain model — plain Python dataclass.

A Session is one conversation thread between a user and the AI.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class Session:
    user_id: uuid.UUID = field(default_factory=uuid.uuid4)
    title: str = "New Session"
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
    updated_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
