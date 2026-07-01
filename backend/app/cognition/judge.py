"""
JudgeService — uses the JUDGE role LLM (Gemini by default) to detect hallucinations.

A hallucination is when the AI says something that conflicts with what it knows.
This service evaluates every assistant response against the current memory snapshot
and returns a structured verdict.

Hallucination types:
  CONTRADICTION  — AI directly contradicts a stored memory
  FABRICATION    — AI states a specific detail not present in any memory
  CONFABULATION  — AI confidently mixes up or combines separate memories
  OVERCONFIDENCE — AI claims certainty about a memory whose confidence < 0.5
  NONE           — response is consistent with stored memories
"""

import asyncio
import json
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone

from app.core.logging import get_logger
from app.llm.manager import LLMManager
from app.llm.models import LLMMessage
from app.llm.roles import LLMRole
from app.models.enums import HallucinationType
from app.models.memory_node import MemoryNode

logger = get_logger(__name__)


@dataclass
class JudgeResult:
    is_hallucination: bool = False
    hallucination_type: str = HallucinationType.NONE
    evidence: str = ""
    affected_memories: list[str] = field(default_factory=list)
    judge_provider: str = "unknown"
    evaluated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class JudgeService:
    """
    Stateless judge — instantiate per-request or share as singleton.
    Uses the JUDGE-role provider (Gemini) so it doesn't consume
    the primary (OpenAI) token budget.
    """

    def __init__(self, llm_manager: LLMManager) -> None:
        self._manager = llm_manager

    async def evaluate(
        self,
        user_message: str,
        assistant_response: str,
        memories: list[MemoryNode],
        session_id: uuid.UUID | None = None,
    ) -> JudgeResult:
        """
        Check whether the assistant_response contradicts or fabricates
        any of the known memories.

        Returns a JudgeResult; never raises — failures return a blank result.
        """
        if not memories or not assistant_response.strip():
            return JudgeResult()

        try:
            provider = self._manager.get_provider_by_role(LLMRole.JUDGE)
        except Exception:
            logger.debug("JudgeService: no JUDGE provider available — skipping.")
            return JudgeResult()

        memory_lines = "\n".join(
            f"- [{n.memory_type}, confidence={round(n.confidence, 2)}] {n.content}"
            for n in memories[:25]  # keep prompt tight
        )

        prompt = (
            "You are a hallucination detector for AI systems. Your job is ONLY to "
            "detect factual conflicts between an AI response and its known memory — "
            "not to judge grammar, style, or quality.\n\n"
            f"STORED MEMORIES (what the AI knows about the user):\n{memory_lines}\n\n"
            f"USER MESSAGE: {user_message}\n\n"
            f"AI RESPONSE: {assistant_response}\n\n"
            "Detect hallucinations. A hallucination is ONLY when the AI:\n"
            "1. CONTRADICTION: States something that directly contradicts a stored memory\n"
            "2. FABRICATION: States a specific detail not present in any memory as if it's known\n"
            "3. CONFABULATION: Confidently mixes up or combines separate memories incorrectly\n"
            "4. OVERCONFIDENCE: Claims high certainty about something with confidence < 0.5\n\n"
            "If the response is consistent with memories, set type to NONE.\n\n"
            "Respond with ONLY valid JSON (no markdown, no code block):\n"
            '{"is_hallucination": true/false, "type": "CONTRADICTION|FABRICATION|CONFABULATION|OVERCONFIDENCE|NONE", '
            '"evidence": "one sentence — what specifically is wrong, or empty string if NONE", '
            '"affected_memories": ["short excerpt of the memory that was contradicted or fabricated"]}'
        )

        try:
            response = await asyncio.wait_for(
                provider.generate_response([LLMMessage(role="user", content=prompt)]),
                timeout=12.0,
            )
            raw = response.content.strip()
            # Strip markdown fences if model added them
            if raw.startswith("```"):
                parts = raw.split("```")
                raw = parts[1] if len(parts) > 1 else raw
                if raw.lower().startswith("json"):
                    raw = raw[4:]
            data = json.loads(raw.strip())

            h_type = str(data.get("type", "NONE")).upper()
            if h_type not in HallucinationType._value2member_map_:
                h_type = HallucinationType.NONE

            return JudgeResult(
                is_hallucination=bool(data.get("is_hallucination", False)),
                hallucination_type=h_type,
                evidence=str(data.get("evidence", ""))[:500],
                affected_memories=data.get("affected_memories", [])[:5],
                judge_provider=provider.provider_name,
            )

        except asyncio.TimeoutError:
            logger.warning("JudgeService: evaluation timed out (12s)")
            return JudgeResult()
        except json.JSONDecodeError as e:
            logger.warning(f"JudgeService: failed to parse judge response JSON: {e}")
            return JudgeResult()
        except Exception as e:
            logger.warning(f"JudgeService: unexpected error: {e}")
            return JudgeResult()
