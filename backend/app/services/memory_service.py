"""
MemoryService — query memory nodes and graph edges for a session.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.repositories.memory_repo import GraphEdgeRepository, MemoryNodeRepository
from app.schemas.memory import GraphEdgeResponse, GraphResponse, MemoryNodeResponse


class MemoryService:
    def __init__(self, table: DynamoTable) -> None:
        self.node_repo = MemoryNodeRepository(table)
        self.edge_repo = GraphEdgeRepository(table)

    async def get_graph(self, session_id: uuid.UUID) -> GraphResponse:
        nodes = await self.node_repo.list_by_session(session_id)
        edges = await self.edge_repo.list_by_session(session_id)
        return GraphResponse(
            session_id=session_id,
            nodes=[MemoryNodeResponse.model_validate(n) for n in nodes],
            edges=[GraphEdgeResponse.model_validate(e) for e in edges],
        )
