"""
OpenAI provider — optional, requires a paid API key.

Uses the official OpenAI async SDK (AsyncOpenAI).
Model: gpt-4o-mini (cheapest capable model).
"""

import openai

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

_MODEL = "gpt-4o-mini"


class OpenAIProvider(BaseLLMProvider):
    def __init__(self, api_key: str) -> None:
        self._client = openai.AsyncOpenAI(api_key=api_key)

    @property
    def provider_name(self) -> str:
        return "openai"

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
        except openai.RateLimitError as e:
            raise RateLimitError(f"OpenAI rate limit exceeded: {e}") from e
        except openai.APITimeoutError as e:
            raise LLMTimeoutError(f"OpenAI request timed out: {e}") from e
        except openai.APIStatusError as e:
            raise APIFailureError(f"OpenAI API error {e.status_code}: {e.message}") from e
        except openai.APIConnectionError as e:
            raise APIFailureError(f"OpenAI connection error: {e}") from e

        usage = completion.usage
        logger.debug(f"OpenAI — tokens: {usage.total_tokens if usage else 'n/a'}")
        return LLMResponse(
            content=completion.choices[0].message.content or "",
            provider=self.provider_name,
            model=_MODEL,
            prompt_tokens=usage.prompt_tokens if usage else None,
            completion_tokens=usage.completion_tokens if usage else None,
        )
