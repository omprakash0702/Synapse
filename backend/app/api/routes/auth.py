"""
Auth routes — POST /auth/register, POST /auth/login
"""

from fastapi import APIRouter, Depends, HTTPException, status

from app.db.dynamodb import DynamoTable, get_table
from app.schemas.user import TokenResponse, UserCreate, UserLogin, UserResponse
from app.services.auth_service import AuthService

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(
    body: UserCreate,
    table: DynamoTable = Depends(get_table),
) -> UserResponse:
    try:
        user = await AuthService(table).register(body)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    return UserResponse.model_validate(user)


@router.post("/login", response_model=TokenResponse)
async def login(
    body: UserLogin,
    table: DynamoTable = Depends(get_table),
) -> TokenResponse:
    result = await AuthService(table).login(body.email, body.password)
    if not result:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return result
