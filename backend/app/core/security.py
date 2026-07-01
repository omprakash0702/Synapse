"""
Authentication helpers — JWT tokens and password hashing.

Passwords are hashed with Argon2 (via passlib + argon2-cffi).
Argon2 has no password length limit (unlike bcrypt's 72-byte cap).
Tokens are signed HS256 JWTs using JWT_SECRET from settings.

Usage:
    from app.core.security import hash_password, verify_password
    from app.core.security import create_access_token, decode_access_token
"""

from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config.settings import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

_pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def hash_password(plain: str) -> str:
    """Return an Argon2 hash of the given plain-text password."""
    return _pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    """Return True if plain matches the Argon2 hash."""
    return _pwd_context.verify(plain, hashed)


def create_access_token(subject: str | Any) -> str:
    """
    Create a signed JWT for the given subject (user ID).

    The token expires after JWT_EXPIRE_MINUTES minutes (default 24 hours).
    """
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.jwt_expire_minutes
    )
    payload = {"sub": str(subject), "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> str | None:
    """
    Decode and verify a JWT.

    Returns the subject (user ID string) on success, or None if the
    token is invalid, expired, or tampered with.
    """
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        return payload.get("sub")
    except JWTError:
        logger.debug("JWT decode failed — invalid or expired token")
        return None
