"""
DynamoDB base repository.

Provides low-level get/put/query/delete helpers that all concrete
repositories share. Concrete repos call these methods and handle their
own item ↔ model conversion.

Key conventions
───────────────
  PK / SK       Composite string keys, e.g. "USER#<id>", "SESSION#<id>"
  Dates         Stored as UTC ISO 8601 strings, e.g. "2024-01-15T12:00:00+00:00"
  UUIDs         Stored as plain strings
  Integers      DynamoDB returns them as Decimal — always call int() on them
  Absent attrs  DynamoDB omits missing fields; None values are stored as null
"""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from boto3.dynamodb.conditions import Key

from app.db.dynamodb import DynamoTable


class BaseRepository:
    def __init__(self, table: DynamoTable) -> None:
        self.table = table

    # ── Key helpers ───────────────────────────────────────────────────────

    @staticmethod
    def _sid(val: uuid.UUID) -> str:
        """UUID → string."""
        return str(val)

    @staticmethod
    def _uid(val: str) -> uuid.UUID:
        """String → UUID."""
        return uuid.UUID(val)

    @staticmethod
    def _dt_str(dt: datetime) -> str:
        """datetime → ISO 8601 UTC string (sortable)."""
        return dt.astimezone(timezone.utc).isoformat()

    @staticmethod
    def _str_dt(s: str) -> datetime:
        """ISO 8601 string → datetime (timezone-aware)."""
        return datetime.fromisoformat(s)

    @staticmethod
    def _int(val: Decimal | int | None) -> int:
        """DynamoDB Decimal → Python int."""
        return int(val) if val is not None else 0

    @staticmethod
    def _step_key(step: int) -> str:
        """Zero-pad step so lexicographic sort == numeric sort."""
        return f"EVENT#{step:010d}"

    # ── Core DynamoDB operations ──────────────────────────────────────────

    async def _put(self, item: dict[str, Any]) -> None:
        """Write one item. Overwrites if PK+SK already exist."""
        await self.table.put_item(Item=item)

    async def _get(self, pk: str, sk: str) -> dict[str, Any] | None:
        """Return one item by exact PK+SK, or None if not found."""
        response = await self.table.get_item(Key={"PK": pk, "SK": sk})
        return response.get("Item")

    async def _query(
        self,
        pk: str,
        sk_prefix: str | None = None,
        index_name: str | None = None,
        pk_attr: str = "PK",
        sk_attr: str = "SK",
        scan_index_forward: bool = True,
    ) -> list[dict[str, Any]]:
        """
        Query by partition key with an optional sort-key prefix filter.

        index_name — pass a GSI name to query a Global Secondary Index.
        pk_attr / sk_attr — override key attribute names for GSIs.
        scan_index_forward=False — return results newest-first.
        """
        condition = Key(pk_attr).eq(pk)
        if sk_prefix:
            condition = condition & Key(sk_attr).begins_with(sk_prefix)

        kwargs: dict[str, Any] = {
            "KeyConditionExpression": condition,
            "ScanIndexForward": scan_index_forward,
        }
        if index_name:
            kwargs["IndexName"] = index_name

        response = await self.table.query(**kwargs)
        return response.get("Items", [])

    async def _delete(self, pk: str, sk: str) -> None:
        """Delete one item by exact PK+SK."""
        await self.table.delete_item(Key={"PK": pk, "SK": sk})
