"""
Gemini provider — free-tier fallback.

Uses google-generativeai with generate_content_async for true async.
Model: gemini-1.5-flash (fast, generous free quota).

Gemini uses its own message format, so _to_prompt() flattens the
standard OpenAI-style list into a single text prompt.
"""

import google.generativeai as genai
from google.api_core import exceptions as google_exc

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

_MODEL = "gemini-1.5-flash"
_ROLE_MAP = {"user": "User", "assistant": "Assistant", "system": "System"}


class GeminiProvider(BaseLLMProvider):
    def __init__(self, api_key: str) -> None:
        genai.configure(api_key=api_key)
        self._model = genai.GenerativeModel(_MODEL)

    @property
    def provider_name(self) -> str:
        return "gemini"

    @property
    def model_name(self) -> str:
        return _MODEL

    async def generate_response(self, messages: list[LLMMessage]) -> LLMResponse:
        prompt = "\n".join(
            f"{_ROLE_MAP.get(m.role, m.role.capitalize())}: {m.content}"
            for m in messages
        )
        try:
            response = await self._model.generate_content_async(prompt)
        except google_exc.ResourceExhausted as e:
            raise RateLimitError(f"Gemini rate limit exceeded: {e}") from e
        except google_exc.DeadlineExceeded as e:
            raise LLMTimeoutError(f"Gemini request timed out: {e}") from e
        except google_exc.GoogleAPICallError as e:
            raise APIFailureError(f"Gemini API error: {e}") from e
        except Exception as e:
            raise APIFailureError(f"Gemini unexpected error: {e}") from e

        logger.debug("Gemini response received")
        return LLMResponse(
            content=response.text,
            provider=self.provider_name,
            model=_MODEL,
        )
