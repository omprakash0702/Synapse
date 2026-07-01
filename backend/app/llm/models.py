"""
Shared Pydantic models and custom exceptions for the LLM provider layer.

All providers return these types — the rest of the application
never sees provider-specific response objects.
"""

from pydantic import BaseModel


# ── Response models ───────────────────────────────────────────────────────

class LLMMessage(BaseModel):
    """A single message in OpenAI-style format (role + content)."""
    role: str    # "system" | "user" | "assistant"
    content: str


class LLMResponse(BaseModel):
    """
    Normalised response from any provider's generate_response() call.
    The business layer only ever sees this type.
    """
    content: str
    provider: str
    model: str
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


class MemoryExtractionResult(BaseModel):
    """
    Result of extract_memories().

    raw_response holds the plain LLM output.
    memories will be populated by the Cognition Engine in Phase 2.
    For now the list is always empty — this method verifies connectivity only.
    """
    raw_response: str
    memories: list[str] = []
    provider: str
    model: str


class ConversationSummary(BaseModel):
    """Result of summarize_conversation()."""
    summary: str
    provider: str
    model: str


# ── Custom exceptions ─────────────────────────────────────────────────────

class LLMError(Exception):
    """Base class for all LLM provider errors."""


class InvalidProviderError(LLMError):
    """Raised when the requested provider name is unknown or unavailable."""


class APIFailureError(LLMError):
    """Raised when the provider API returns an unexpected error."""


class RateLimitError(LLMError):
    """Raised when the provider returns a rate-limit response (HTTP 429)."""


class LLMTimeoutError(LLMError):
    """Raised when a provider request exceeds its timeout."""
