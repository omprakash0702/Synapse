"""
User domain model — plain Python dataclass.

No SQLAlchemy. The repository layer handles serialization to/from DynamoDB.
Services construct and read these objects; Pydantic schemas validate them
for the API layer via model_validate(..., from_attributes=True).
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class User:
    email: str = ""
    hashed_password: str = ""
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
