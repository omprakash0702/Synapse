"""
GraphEdge domain model — plain Python dataclass.

Directed connection between two MemoryNodes, used by React Flow.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class GraphEdge:
    session_id: uuid.UUID = field(default_factory=uuid.uuid4)
    source_node_id: uuid.UUID = field(default_factory=uuid.uuid4)
    target_node_id: uuid.UUID = field(default_factory=uuid.uuid4)
    label: str | None = None
    id: uuid.UUID = field(default_factory=uuid.uuid4)
    created_at: datetime = field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
