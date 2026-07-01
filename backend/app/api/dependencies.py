"""
FastAPI shared dependencies.

get_table()        — yields the DynamoDB Table resource (defined in db/dynamodb.py)
get_current_user() — decodes the Bearer JWT, returns the authenticated User model

Usage in a route:
    from app.api.dependencies import get_current_user
    from app.db.dynamodb import get_table, DynamoTable
    from fastapi import Depends

    @router.get("/me")
    async def me(
        table: DynamoTable = Depends(get_table),
        current_user: User = Depends(get_current_user),
    ):
        ...
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.security import decode_access_token
from app.db.dynamodb import DynamoTable, get_table
from app.models.user import User
from app.repositories.user_repo import UserRepository

_bearer          = HTTPBearer(auto_error=True)
_bearer_optional = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    table: DynamoTable = Depends(get_table),
) -> User:
    """
    Validate the Bearer JWT and return the authenticated User.

    Raises HTTP 401 if the token is invalid/expired or the user no longer exists.
    """
    token = credentials.credentials
    user_id = decode_access_token(token)

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await UserRepository(table).get_by_id_str(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


async def get_current_user_optional(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_optional),
    table: DynamoTable = Depends(get_table),
) -> User | None:
    """
    Like get_current_user but returns None instead of raising 401.
    Used by the MCP endpoint which allows unauthenticated tool calls
    for read-only tools while still supporting user-scoped tools.
    """
    if not credentials:
        return None
    user_id = decode_access_token(credentials.credentials)
    if not user_id:
        return None
    return await UserRepository(table).get_by_id_str(user_id)
