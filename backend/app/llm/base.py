"""
Abstract base class for all LLM providers.

Every concrete provider (Groq, Gemini, OpenAI) must implement:
  - provider_name  (property)
  - model_name     (property)
  - generate_response()

extract_memories() and summarize_conversation() are concrete here —
they delegate to generate_response() so all providers share identical
prompt text and response parsing. Override only if a provider needs
different behaviour (e.g. structured output mode).
"""

from abc import ABC, abstractmethod

from app.llm.models import (
    ConversationSummary,
    LLMMessage,
    LLMResponse,
    MemoryExtractionResult,
)


class BaseLLMProvider(ABC):

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Identifier string, e.g. 'groq', 'gemini', 'openai'."""

    @property
    @abstractmethod
    def model_name(self) -> str:
        """The specific model this provider instance uses."""

    @abstractmethod
    async def generate_response(self, messages: list[LLMMessage]) -> LLMResponse:
        """
        Send a list of messages and return the assistant reply.
        All providers normalise their native response into LLMResponse.
        """

    # ── Shared concrete methods ───────────────────────────────────────────

    async def extract_memories(
        self, messages: list[LLMMessage]
    ) -> MemoryExtractionResult:
        """Ask the provider to surface memorable facts from a conversation."""
        prompt = messages + [
            LLMMessage(
                role="user",
                content="List the key facts worth remembering from this conversation.",
            )
        ]
        response = await self.generate_response(prompt)
        return MemoryExtractionResult(
            raw_response=response.content,
            provider=self.provider_name,
            model=self.model_name,
        )

    async def summarize_conversation(
        self, messages: list[LLMMessage]
    ) -> ConversationSummary:
        """Condense the conversation into a short summary string."""
        prompt = messages + [
            LLMMessage(
                role="user",
                content="Summarise this conversation in one sentence.",
            )
        ]
        response = await self.generate_response(prompt)
        return ConversationSummary(
            summary=response.content,
            provider=self.provider_name,
            model=self.model_name,
        )
