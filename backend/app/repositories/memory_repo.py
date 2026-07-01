"""
MemoryNodeRepository and GraphEdgeRepository.

MemoryNode key design:
  PK = "SESSION#<session_id>"
  SK = "NODE#<node_id>"

GraphEdge key design:
  PK = "SESSION#<session_id>"
  SK = "EDGE#<edge_id>"

New fields (memory_type, importance, confidence, source_message_id) are
read with .get() defaults so existing DynamoDB items without them load cleanly.
"""

import uuid

from app.db.dynamodb import DynamoTable
from app.models.graph_edge import GraphEdge
from app.models.memory_node import MemoryNode
from app.repositories.base import BaseRepository


class MemoryNodeRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    def _to_item(self, node: MemoryNode) -> dict:
        sid = self._sid(node.session_id)
        item: dict = {
            "PK":              f"SESSION#{sid}",
            "SK":              f"NODE#{self._sid(node.id)}",
            "type":            "MEMORY_NODE",
            "id":              self._sid(node.id),
            "session_id":      sid,
            "content":         node.content,
            "created_at":      self._dt_str(node.created_at),
            "last_updated_at": self._dt_str(node.last_updated_at),
            "memory_type":     node.memory_type,
            "importance":      node.importance,
            "confidence":      str(node.confidence),   # DynamoDB stores as String to avoid float rounding
        }
        if node.source_message_id is not None:
            item["source_message_id"] = self._sid(node.source_message_id)
        item["access_count"]    = node.access_count
        item["retention_score"] = str(node.retention_score)
        return item

    def _from_item(self, item: dict) -> MemoryNode:
        src = item.get("source_message_id")
        return MemoryNode(
            id=               self._uid(item["id"]),
            session_id=       self._uid(item["session_id"]),
            content=          item["content"],
            created_at=       self._str_dt(item["created_at"]),
            last_updated_at=  self._str_dt(item["last_updated_at"]),
            memory_type=      item.get("memory_type", "FACT"),
            importance=       self._int(item.get("importance", 50)),
            confidence=       float(item.get("confidence", "0.7")),
            source_message_id=self._uid(src) if src else None,
            access_count=     self._int(item.get("access_count", 0)),
            retention_score=  float(item.get("retention_score", "1.0")),
        )

    async def save(self, node: MemoryNode) -> MemoryNode:
        await self._put(self._to_item(node))
        return node

    async def get_by_id(
        self, session_id: uuid.UUID, node_id: uuid.UUID
    ) -> MemoryNode | None:
        item = await self._get(
            pk=f"SESSION#{self._sid(session_id)}",
            sk=f"NODE#{self._sid(node_id)}",
        )
        return self._from_item(item) if item else None

    async def list_by_session(self, session_id: uuid.UUID) -> list[MemoryNode]:
        sid = self._sid(session_id)
        items = await self._query(pk=f"SESSION#{sid}", sk_prefix="NODE#")
        return [self._from_item(i) for i in items]


class GraphEdgeRepository(BaseRepository):
    def __init__(self, table: DynamoTable) -> None:
        super().__init__(table)

    def _to_item(self, edge: GraphEdge) -> dict:
        sid = self._sid(edge.session_id)
        item: dict = {
            "PK":             f"SESSION#{sid}",
            "SK":             f"EDGE#{self._sid(edge.id)}",
            "type":           "GRAPH_EDGE",
            "id":             self._sid(edge.id),
            "session_id":     sid,
            "source_node_id": self._sid(edge.source_node_id),
            "target_node_id": self._sid(edge.target_node_id),
            "created_at":     self._dt_str(edge.created_at),
        }
        if edge.label is not None:
            item["label"] = edge.label
        return item

    def _from_item(self, item: dict) -> GraphEdge:
        return GraphEdge(
            id=             self._uid(item["id"]),
            session_id=     self._uid(item["session_id"]),
            source_node_id= self._uid(item["source_node_id"]),
            target_node_id= self._uid(item["target_node_id"]),
            label=          item.get("label"),
            created_at=     self._str_dt(item["created_at"]),
        )

    async def save(self, edge: GraphEdge) -> GraphEdge:
        await self._put(self._to_item(edge))
        return edge

    async def list_by_session(self, session_id: uuid.UUID) -> list[GraphEdge]:
        sid = self._sid(session_id)
        items = await self._query(pk=f"SESSION#{sid}", sk_prefix="EDGE#")
        return [self._from_item(i) for i in items]
