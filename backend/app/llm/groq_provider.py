"""
Groq provider — primary LLM for development.

Uses the official Groq async SDK (AsyncGroq).
Model: llama-3.3-70b-versatile (fast, generous free tier).
"""

import groq

from app.core.logging import get_logger
from app.llm.base import BaseLLMProvider
from app.llm.models import (
    APIFailureError,
    LLMMessage,
    LLMResponse,
    LLMTimeoutError,
    RateLimitError,
)

logger = get_logger(__name__)

_MODEL = "llama-3.3-70b-versatile"


class GroqProvider(BaseLLMProvider):
    def __init__(self, api_key: str) -> None:
        self._client = groq.AsyncGroq(api_key=api_key)

    @property
    def provider_name(self) -> str:
        return "groq"

    @property
    def model_name(self) -> str:
        return _MODEL

    async def generate_response(self, messages: list[LLMMessage]) -> LLMResponse:
        try:
            completion = await self._client.chat.completions.create(
                model=_MODEL,
                messages=[{"role": m.role, "content": m.content} for m in messages],
                max_tokens=1024,
            )
        except groq.RateLimitError as e:
            raise RateLimitError(f"Groq rate limit exceeded: {e}") from e
        except groq.APITimeoutError as e:
            raise LLMTimeoutError(f"Groq request timed out: {e}") from e
        except groq.APIStatusError as e:
            raise APIFailureError(f"Groq API error {e.status_code}: {e.message}") from e
        except groq.APIConnectionError as e:
            raise APIFailureError(f"Groq connection error: {e}") from e

        usage = completion.usage
        logger.debug(f"Groq — tokens: {usage.total_tokens if usage else 'n/a'}")
        return LLMResponse(
            content=completion.choices[0].message.content or "",
            provider=self.provider_name,
            model=_MODEL,
            prompt_tokens=usage.prompt_tokens if usage else None,
            completion_tokens=usage.completion_tokens if usage else None,
        )
