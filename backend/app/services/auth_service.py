"""
AuthService — user registration and login.
Business logic is unchanged. Only the storage type changed from
AsyncSession to DynamoTable.
"""

from app.core.logging import get_logger
from app.core.security import create_access_token, hash_password, verify_password
from app.db.dynamodb import DynamoTable
from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.user import TokenResponse, UserCreate, UserResponse

logger = get_logger(__name__)


class AuthService:
    def __init__(self, table: DynamoTable) -> None:
        self.repo = UserRepository(table)

    async def register(self, data: UserCreate) -> User:
        """Create a new user. Raises ValueError if email is taken."""
        existing = await self.repo.get_by_email(data.email)
        if existing:
            raise ValueError("An account with this email already exists.")
        user = User(email=data.email, hashed_password=hash_password(data.password))
        saved = await self.repo.save(user)
        logger.info(f"New user registered: {saved.email}")
        return saved

    async def login(self, email: str, password: str) -> TokenResponse | None:
        """
        Verify credentials and return a token response.
        Returns None on any failure — never reveal which field was wrong.
        """
        user = await self.repo.get_by_email(email)
        if not user or not verify_password(password, user.hashed_password):
            logger.debug(f"Failed login attempt for {email}")
            return None
        token = create_access_token(str(user.id))
        return TokenResponse(access_token=token, user=UserResponse.model_validate(user))
