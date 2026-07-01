"""
OverexplanationDetector — uses the SCANNER role LLM (Groq) to quickly flag
assistant responses that are unnecessarily long, repetitive, or hedging.

Why AI overexplains:
  HEDGING     — uncertain about memories, adds excessive "maybe", "I think", "it's possible"
  REPETITION  — restates facts the user already stated (already in memory)
  LOW_SIGNAL  — filler phrases that pad length without adding information
  VERBOSE     — uses 50 words where 10 would do

The scanner is intentionally lightweight — Groq's speed matters more than
depth here. Only responses above a word-count threshold are scanned,
and the scan uses a capped prompt to keep latency low.
"""

import asyncio
import json
from dataclasses import dataclass, field

from app.core.logging import get_logger
from app.llm.manager import LLMManager
from app.llm.models import LLMMessage
from app.llm.roles import LLMRole
from app.models.enums import OverexplanationFlag
from app.models.memory_node import MemoryNode

logger = get_logger(__name__)

# Only scan responses longer than this word count
_MIN_WORDS_TO_SCAN = 35

# Score threshold above which we flag as overexplanation
_FLAG_THRESHOLD = 0.25


@dataclass
class OverexplanationResult:
    is_flagged: bool = False
    score: float = 0.0                               # 0.0 = concise, 1.0 = very overexplanatory
    flags: list[str] = field(default_factory=list)   # OverexplanationFlag values
    reason: str = ""
    scanner_provider: str = "unknown"
    word_count: int = 0
    skipped: bool = False  # True if response was too short to scan


class OverexplanationDetector:
    """
    Stateless detector — instantiate per-request or share as singleton.
    Uses the SCANNER-role provider (Groq) so it doesn't consume
    the paid (OpenAI) quota for what is effectively a lightweight audit.
    """

    def __init__(self, llm_manager: LLMManager) -> None:
        self._manager = llm_manager

    async def scan(
        self,
        user_message: str,
        assistant_response: str,
        memories: list[MemoryNode],
    ) -> OverexplanationResult:
        """
        Quickly scan an assistant response for overexplanation patterns.

        Returns an OverexplanationResult; never raises — failures return a
        blank (not flagged) result so chat flow is never affected.
        """
        word_count = len(assistant_response.split())

        if word_count < _MIN_WORDS_TO_SCAN:
            return OverexplanationResult(skipped=True, word_count=word_count)

        try:
            provider = self._manager.get_provider_by_role(LLMRole.SCANNER)
        except Exception:
            logger.debug("OverexplanationDetector: no SCANNER provider — skipping.")
            return OverexplanationResult(skipped=True, word_count=word_count)

        known_facts = "\n".join(f"- {n.content}" for n in memories[:12]) or "None yet"
        query_words = len(user_message.split())

        prompt = (
            "Rate this AI response for overexplanation. Be fast and direct.\n\n"
            f"USER QUERY ({query_words} words): {user_message[:300]}\n"
            f"AI RESPONSE ({word_count} words):\n{assistant_response[:600]}\n\n"
            "WHAT THE AI ALREADY KNOWS ABOUT THE USER:\n"
            f"{known_facts}\n\n"
            "Check ONLY for:\n"
            "- HEDGING: excessive 'maybe', 'I think', 'possibly', 'I'm not sure' phrases\n"
            "- REPETITION: restating facts the AI already knows about the user (see list above)\n"
            "- LOW_SIGNAL: filler sentences that add length but no real information\n"
            "- VERBOSE: using 40 words where 10 would be clear and sufficient\n\n"
            f"Score 0.0 (perfectly concise) to 1.0 (extremely overexplanatory).\n"
            f"Only include a flag if it's clearly present. Leave flags empty if score < {_FLAG_THRESHOLD}.\n\n"
            'JSON only, no explanation:\n'
            '{"score": 0.0, "flags": ["HEDGING"|"REPETITION"|"LOW_SIGNAL"|"VERBOSE"], "reason": "one sentence or empty"}'
        )

        try:
            response = await asyncio.wait_for(
                provider.generate_response([LLMMessage(role="user", content=prompt)]),
                timeout=8.0,
            )
            raw = response.content.strip()
            if raw.startswith("```"):
                parts = raw.split("```")
                raw = parts[1] if len(parts) > 1 else raw
                if raw.lower().startswith("json"):
                    raw = raw[4:]
            data = json.loads(raw.strip())

            score = max(0.0, min(1.0, float(data.get("score", 0.0))))
            raw_flags = [f.upper() for f in data.get("flags", [])]
            valid_flags = [f for f in raw_flags if f in OverexplanationFlag._value2member_map_]

            return OverexplanationResult(
                is_flagged=score > _FLAG_THRESHOLD,
                score=round(score, 3),
                flags=valid_flags,
                reason=str(data.get("reason", ""))[:300],
                scanner_provider=provider.provider_name,
                word_count=word_count,
            )

        except asyncio.TimeoutError:
            logger.warning("OverexplanationDetector: scan timed out (8s)")
            return OverexplanationResult(skipped=True, word_count=word_count)
        except json.JSONDecodeError as e:
            logger.warning(f"OverexplanationDetector: failed to parse scanner response: {e}")
            return OverexplanationResult(skipped=True, word_count=word_count)
        except Exception as e:
            logger.warning(f"OverexplanationDetector: unexpected error: {e}")
            return OverexplanationResult(skipped=True, word_count=word_count)
