"""
LLM Provider Role System

Maps each functional role to the best available provider:

  CHAT    → OpenAI   (primary, paid — best quality for user-facing conversation + extraction)
  JUDGE   → Gemini   (free tier — evaluation, fact-checking, hallucination detection)
  SCANNER → Groq     (free tier — fastest LLM, used for quick classification passes)

Assignment is preference-ordered: if the preferred provider for a role is not
loaded (missing API key), the next one in the list is tried automatically.
This means the system degrades gracefully when keys are absent.
"""

from enum import Enum


class LLMRole(str, Enum):
    CHAT    = "chat"     # Main conversation responses + memory extraction
    JUDGE   = "judge"    # Hallucination detection, fact-checking, evaluation
    SCANNER = "scanner"  # Fast scanning: overexplanation, quick classification


# Role → ordered provider preference (first available wins)
ROLE_PREFERENCES: dict[LLMRole, list[str]] = {
    LLMRole.CHAT:    ["openai", "groq",   "gemini"],
    LLMRole.JUDGE:   ["gemini", "openai", "groq"],
    LLMRole.SCANNER: ["groq",   "gemini", "openai"],
}

# Human-readable description of each role (used in API + UI)
ROLE_DESCRIPTIONS: dict[LLMRole, str] = {
    LLMRole.CHAT:    "Generates responses and extracts memories",
    LLMRole.JUDGE:   "Detects hallucinations by checking responses against stored memories",
    LLMRole.SCANNER: "Fast-scans responses for overexplanation, hedging, and repetition",
}
