"""
LLM provider layer.

Public surface — everything the rest of the app needs:

    from app.llm import BaseLLMProvider, LLMResponse, LLMManager, get_llm_manager

Never import concrete providers (GroqProvider, etc.) outside this package.
"""

from app.llm.base import BaseLLMProvider
from app.llm.manager import LLMManager, get_llm_manager, get_manager
from app.llm.models import (
    ConversationSummary,
    LLMMessage,
    LLMResponse,
    MemoryExtractionResult,
    # Exceptions
    LLMError,
    InvalidProviderError,
    APIFailureError,
    RateLimitError,
    LLMTimeoutError,
)

__all__ = [
    "BaseLLMProvider",
    "LLMManager",
    "get_llm_manager",
    "get_manager",
    "LLMMessage",
    "LLMResponse",
    "MemoryExtractionResult",
    "ConversationSummary",
    "LLMError",
    "InvalidProviderError",
    "APIFailureError",
    "RateLimitError",
    "LLMTimeoutError",
]
