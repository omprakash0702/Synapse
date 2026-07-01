"""
Application-wide logging configuration.

Call configure_logging() once at startup (in main.py lifespan).
Use get_logger(__name__) everywhere else to get a named logger.

Example:
    from app.core.logging import get_logger
    logger = get_logger(__name__)
    logger.info("Session created", extra={"session_id": str(id)})
"""

import logging
import sys

from app.config.settings import settings


def configure_logging() -> None:
    """
    Configure the root logger.

    In debug mode all SQL queries are printed.
    In production, SQLAlchemy and uvicorn access logs are quieted.
    """
    level = logging.DEBUG if settings.debug else logging.INFO

    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        stream=sys.stdout,
        force=True,
    )

    if not settings.debug:
        logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
        logging.getLogger("httpx").setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    """Return a named logger. Pass __name__ from the calling module."""
    return logging.getLogger(name)
