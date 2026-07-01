"""
MemoryExtractor — sends the conversation turn to the active LLM provider
and parses the response into a list of candidate memory strings.

Design decisions
────────────────
- Uses generate_response() so the extractor controls the prompt precisely.
- Prompt now includes recent conversation history so the LLM can surface
  facts that reference prior context (e.g. "still" implies a previous state).
- Parsing is line-based: handles bullet lists, numbered lists, plain text.
- Never raises — if the LLM fails, returns an empty list and logs.
"""

import re
import uuid
from typing import TYPE_CHECKING

from app.core.logging import get_logger
from app.llm.manager import LLMManager
from app.llm.models import LLMError, LLMMessage

if TYPE_CHECKING:
    pass

logger = get_logger(__name__)

# Max prior turns to include in extraction context (each turn = user + assistant)
_CONTEXT_TURNS = 6

_EXTRACTION_PROMPT = """\
You are a memory extraction system. Your job is to identify concrete, \
specific facts about the user from the current conversation turn.

{context_section}
Current turn:
User: {user_message}
Assistant: {assistant_response}

Instructions:
- Extract facts about the user only (not general knowledge or assistant statements).
- Return each fact as one plain sentence per line.
- No bullet points, numbers, labels, or punctuation prefixes.
- Skip greetings, thanks, filler, and questions the user is asking.
- Include: names, ages, locations, occupations, preferences, goals, habits, \
relationships, skills, past events, beliefs, constraints (allergies, diet, etc.).
- If the user contradicts something from context, still extract the new claim.

Facts about the user:"""

_CONTEXT_HEADER = "Recent conversation context (for reference):\n{turns}\n\n"


class MemoryExtractor:
    """
    Calls the active LLM provider and returns a list of raw memory strings.
    Each string is one candidate memory — the classifier scores and types it.
    """

    def __init__(self, llm_manager: LLMManager) -> None:
        self._manager = llm_manager

    async def extract(
        self,
        user_message: str,
        assistant_response: str,
        source_message_id: uuid.UUID | None = None,
        history_messages: list[LLMMessage] | None = None,
    ) -> list[str]:
        """
        Send the turn to the LLM and return candidate memory strings.
        Returns [] on any LLM failure (chat must still succeed).
        """
        context_section = _build_context(history_messages or [])
        prompt = _EXTRACTION_PROMPT.format(
            context_section=context_section,
            user_message=user_message,
            assistant_response=assistant_response,
        )
        last_error: LLMError | None = None
        for provider in self._manager.provider_chain():
            try:
                response = await provider.generate_response(
                    [LLMMessage(role="user", content=prompt)]
                )
                candidates = _parse_response(response.content)
                logger.debug(
                    f"MemoryExtractor: {len(candidates)} candidates from "
                    f"{len(response.content)} chars "
                    f"(context_turns={len(history_messages or []) // 2})"
                )
                return candidates
            except LLMError as e:
                last_error = e
                logger.warning(f"MemoryExtractor: provider '{provider.provider_name}' failed — trying next: {e}")
            except Exception as e:
                logger.error(f"MemoryExtractor: unexpected error — {e}")
                return []

        logger.warning(f"MemoryExtractor: all LLM providers failed — {last_error}")
        return []


# ── Helpers ───────────────────────────────────────────────────────────────

def _build_context(history: list[LLMMessage]) -> str:
    """Format the last N turns as a readable context block."""
    if not history:
        return ""
    recent = history[-(_CONTEXT_TURNS * 2):]
    lines: list[str] = []
    for msg in recent:
        prefix = "User" if msg.role == "user" else "Assistant"
        lines.append(f"{prefix}: {msg.content}")
    return _CONTEXT_HEADER.format(turns="\n".join(lines))


# Matches common list prefixes: "- ", "• ", "1. ", "2) ", "* ", etc.
_LIST_PREFIX = re.compile(r"^[\-\*•\d]+[.):\-\s]+")


def _parse_response(raw: str) -> list[str]:
    """
    Convert raw LLM output into a list of candidate memory strings.

    1. Split on newlines
    2. Strip list-style prefixes (bullets, numbers)
    3. Drop empty lines and lines shorter than 3 words
    4. Deduplicate while preserving order
    """
    seen: set[str] = set()
    results: list[str] = []

    for line in raw.splitlines():
        line = _LIST_PREFIX.sub("", line).strip()
        if not line:
            continue
        if len(line.split()) < 3:
            continue
        lower = line.lower()
        if lower not in seen:
            seen.add(lower)
            results.append(line)

    return results
