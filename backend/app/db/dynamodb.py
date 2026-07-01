"""
DynamoDB client, table dependency, and one-time table setup.

Three things live here:
  1. get_table()        — FastAPI dependency, yields the DynamoDB Table resource
  2. create_table()     — idempotent table + GSI creation, called at startup
  3. DynamoTable        — type alias used in services and repositories

Single-table design
───────────────────
All entities share one DynamoDB table named by DYNAMODB_TABLE_NAME.
Every item has a PK (partition key) and SK (sort key) string.

Key patterns:
  User            PK=USER#<id>          SK=USER#<id>
  Session         PK=SESSION#<id>       SK=SESSION#<id>
  Message         PK=SESSION#<id>       SK=MSG#<iso>#<id>
  MemoryNode      PK=SESSION#<id>       SK=NODE#<id>
  MemoryEvent     PK=SESSION#<id>       SK=EVENT#<step_padded>
  GraphEdge       PK=SESSION#<id>       SK=EDGE#<id>

Global Secondary Indexes:
  email-index           PK=email          → user lookup by email
  user-sessions-index   PK=GSI_PK (USER#<user_id>)
                        SK=GSI_SK (created_at ISO string)
                        → list sessions for a user, sorted by time
"""

from collections.abc import AsyncGenerator
from typing import Any

import aioboto3
from botocore.exceptions import ClientError

from app.config.settings import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# Type alias — used in service and repository __init__ signatures
DynamoTable = Any

# One shared aioboto3 session for the process lifetime
_session = aioboto3.Session()


def _resource_kwargs() -> dict:
    """Build kwargs for boto3 resource, skipping empty optional fields."""
    kwargs: dict = {"region_name": settings.aws_region}
    if settings.aws_endpoint_url:
        kwargs["endpoint_url"] = settings.aws_endpoint_url
    if settings.aws_access_key_id:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
    if settings.aws_secret_access_key:
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
    return kwargs


async def get_table() -> AsyncGenerator[DynamoTable, None]:
    """
    FastAPI dependency — yields the DynamoDB Table resource.

    Usage in a route:
        from app.db.dynamodb import get_table, DynamoTable
        from fastapi import Depends

        @router.get("/example")
        async def example(table: DynamoTable = Depends(get_table)):
            ...
    """
    async with _session.resource("dynamodb", **_resource_kwargs()) as dynamodb:
        table = await dynamodb.Table(settings.dynamodb_table_name)
        yield table


async def create_table() -> None:
    """
    Create the DynamoDB table with both GSIs if it does not exist.

    Idempotent — safe to call on every startup.
    In production (real AWS), the table is usually pre-provisioned via
    Terraform/CloudFormation. This function is mainly for DynamoDB Local
    in development and for automated test setup.
    """
    async with _session.resource("dynamodb", **_resource_kwargs()) as dynamodb:
        try:
            table = await dynamodb.create_table(
                TableName=settings.dynamodb_table_name,
                KeySchema=[
                    {"AttributeName": "PK", "KeyType": "HASH"},
                    {"AttributeName": "SK", "KeyType": "RANGE"},
                ],
                AttributeDefinitions=[
                    {"AttributeName": "PK",     "AttributeType": "S"},
                    {"AttributeName": "SK",     "AttributeType": "S"},
                    {"AttributeName": "email",  "AttributeType": "S"},
                    {"AttributeName": "GSI_PK", "AttributeType": "S"},
                    {"AttributeName": "GSI_SK", "AttributeType": "S"},
                ],
                GlobalSecondaryIndexes=[
                    {
                        "IndexName": "email-index",
                        "KeySchema": [
                            {"AttributeName": "email", "KeyType": "HASH"},
                        ],
                        "Projection": {"ProjectionType": "ALL"},
                    },
                    {
                        "IndexName": "user-sessions-index",
                        "KeySchema": [
                            {"AttributeName": "GSI_PK", "KeyType": "HASH"},
                            {"AttributeName": "GSI_SK", "KeyType": "RANGE"},
                        ],
                        "Projection": {"ProjectionType": "ALL"},
                    },
                ],
                BillingMode="PAY_PER_REQUEST",
            )
            await table.wait_until_exists()
            logger.info(f"DynamoDB table '{settings.dynamodb_table_name}' created.")
        except ClientError as e:
            if e.response["Error"]["Code"] == "ResourceInUseException":
                logger.info(f"DynamoDB table '{settings.dynamodb_table_name}' already exists.")
            else:
                raise
