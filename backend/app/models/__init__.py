"""
Domain model classes.

These are plain Python dataclasses — no ORM, no SQLAlchemy.
Repositories handle serialization to/from DynamoDB.
Pydantic schemas read them via from_attributes=True.
"""

from app.models.user import User
from app.models.session import Session
from app.models.message import Message
from app.models.memory_node import MemoryNode
from app.models.memory_event import MemoryEvent
from app.models.graph_edge import GraphEdge

__all__ = [
    "User",
    "Session",
    "Message",
    "MemoryNode",
    "MemoryEvent",
    "GraphEdge",
]
