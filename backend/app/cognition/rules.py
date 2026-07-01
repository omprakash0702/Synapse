"""
Stateless cognition rules.

Every function here is pure: no I/O, no side effects, one responsibility.
The engine and classifier call these; they never call each other.

Rule summary
────────────
is_filler()            — drop greetings / acknowledgements / noise
is_short_conversation()— skip extraction for very brief turns
classify_type()        — keyword-heuristic MemoryType assignment
score_importance()     — 0-100, increases with emphasis and repetition
score_confidence()     — 0.0-1.0, increases for confirmed facts
adjust_for_repetition()— bump importance / confidence on re-occurrence
is_contradiction()     — detect negation overlap between two memory texts
text_similarity()      — Jaccard word-set overlap (no embeddings)
"""

import re

from app.cognition.models import MemoryType


# ── Constants ─────────────────────────────────────────────────────────────

# Exact or leading-phrase matches that are filler
_FILLER_EXACT: frozenset[str] = frozenset({
    "hi", "hello", "hey", "howdy", "greetings",
    "ok", "okay", "sure", "alright", "yes", "no", "yep", "nope",
    "thanks", "thank you", "thx", "ty", "cheers",
    "got it", "i see", "understood", "makes sense", "sounds good",
    "great", "awesome", "cool", "nice", "good", "wow",
    "please", "sorry", "excuse me",
})

_FILLER_PREFIXES: tuple[str, ...] = (
    "hi ", "hello ", "hey ", "ok ", "okay ",
    "thanks for", "thank you for", "that's great", "that's awesome",
    "sounds good", "got it", "i see",
)

# Keyword sets for type classification (checked in priority order)
_PREFERENCE_WORDS: frozenset[str] = frozenset({
    "prefer", "like", "love", "hate", "enjoy", "dislike", "favourite",
    "favorite", "rather", "instead of", "over",
})

_GOAL_WORDS: frozenset[str] = frozenset({
    "want to", "need to", "trying to", "plan to", "aim to",
    "working on", "building", "creating", "goal is", "objective",
    "intend to", "going to", "hoping to",
})

_EPISODIC_WORDS: frozenset[str] = frozenset({
    "yesterday", "last week", "last month", "last year",
    "earlier", "before", "used to", "remember when",
    "in the past", "previously",
})

_QUESTION_WORDS: frozenset[str] = frozenset({
    "how to", "how do", "what is", "what are", "why is",
    "when does", "where is", "can you", "could you",
})

# Words that increase importance (user emphasis)
_EMPHASIS_WORDS: frozenset[str] = frozenset({
    "important", "critical", "always", "never", "must", "essential",
    "key", "crucial", "definitely", "absolutely", "remember",
    "note", "please note", "make sure",
})

# Negation words used in contradiction detection
_NEGATION_WORDS: frozenset[str] = frozenset({
    "not", "never", "no", "don't", "doesn't", "didn't",
    "won't", "can't", "isn't", "aren't", "wasn't", "weren't",
    "no longer", "stopped", "quit", "changed",
})

# A turn with fewer total words than this is considered too short
_MIN_WORDS_FOR_EXTRACTION = 20


# ── Filler detection ──────────────────────────────────────────────────────

def is_filler(text: str) -> bool:
    """
    Return True if text is a greeting, acknowledgement, or noise.

    Checks are ordered cheapest-first:
    1. Too short (< 4 chars)
    2. Exact match in _FILLER_EXACT
    3. Starts with a _FILLER_PREFIXES phrase
    4. Contains only punctuation / whitespace
    """
    stripped = text.strip().lower()

    if len(stripped) < 4:
        return True

    if stripped in _FILLER_EXACT:
        return True

    for prefix in _FILLER_PREFIXES:
        if stripped.startswith(prefix):
            return True

    # Only punctuation / numbers → noise
    if re.fullmatch(r"[\W\d\s]+", stripped):
        return True

    return False


# ── Conversation length gate ──────────────────────────────────────────────

def is_short_conversation(user_message: str, assistant_response: str) -> bool:
    """
    Return True when the turn is too brief to extract meaningful memories.
    Very short turns produce filler only — skipping saves an LLM call.
    """
    total_words = len(user_message.split()) + len(assistant_response.split())
    return total_words < _MIN_WORDS_FOR_EXTRACTION


# ── Type classification ───────────────────────────────────────────────────

def classify_type(text: str) -> MemoryType:
    """
    Assign a MemoryType to a text string using keyword heuristics.
    Priority order: PREFERENCE > GOAL > EPISODIC > QUESTION > FACT.
    Short-term and long-term are not assigned here — the engine promotes
    facts to LONG_TERM after they are reinforced enough.
    """
    lower = text.lower()

    if any(w in lower for w in _PREFERENCE_WORDS):
        return MemoryType.PREFERENCE

    if any(w in lower for w in _GOAL_WORDS):
        return MemoryType.GOAL

    if any(w in lower for w in _EPISODIC_WORDS):
        return MemoryType.EPISODIC

    if "?" in text or any(w in lower for w in _QUESTION_WORDS):
        return MemoryType.QUESTION

    return MemoryType.FACT


# ── Importance scoring ────────────────────────────────────────────────────

def score_importance(text: str, repetition_count: int = 0) -> int:
    """
    Return an importance score in [0, 100].

    Base: 50
    +20  if the text contains emphasis keywords
    +10  if it is a PREFERENCE or GOAL
    +5   per prior repetition (capped at +20)
    -10  if it is a QUESTION (questions are less durable than facts)
    -5   if the text is very short (< 5 words — likely low-signal)
    """
    lower = text.lower()
    score = 50

    if any(w in lower for w in _EMPHASIS_WORDS):
        score += 20

    memory_type = classify_type(text)
    if memory_type in (MemoryType.PREFERENCE, MemoryType.GOAL):
        score += 10
    elif memory_type == MemoryType.QUESTION:
        score -= 10

    score += min(repetition_count * 5, 20)

    if len(text.split()) < 5:
        score -= 5

    return max(0, min(100, score))


# ── Confidence scoring ────────────────────────────────────────────────────

def score_confidence(memory_type: MemoryType, repetitions: int = 1) -> float:
    """
    Return a confidence value in [0.0, 1.0].

    Preferences and goals start higher (more explicit).
    Each additional repetition adds 0.1 (capped at 0.99).
    """
    base = {
        MemoryType.PREFERENCE: 0.80,
        MemoryType.GOAL:       0.75,
        MemoryType.FACT:       0.70,
        MemoryType.EPISODIC:   0.65,
        MemoryType.QUESTION:   0.60,
        MemoryType.CONTEXT:    0.65,
        MemoryType.LONG_TERM:  0.80,
        MemoryType.SHORT_TERM: 0.55,
    }.get(memory_type, 0.70)

    return min(0.99, base + (repetitions - 1) * 0.1)


# ── Repetition adjustment ─────────────────────────────────────────────────

def adjust_for_repetition(
    importance: int, confidence: float, memory_type: MemoryType
) -> tuple[int, float]:
    """
    Boost importance and confidence for a fact seen a second time.
    Used by the engine when it detects a REINFORCED memory.
    """
    new_importance  = min(100, importance + 10)
    new_confidence  = min(0.99, confidence + 0.1)
    return new_importance, new_confidence


# ── Text similarity ───────────────────────────────────────────────────────

def text_similarity(a: str, b: str) -> float:
    """
    Jaccard similarity on word-sets (case-insensitive, punctuation stripped).
    Returns 0.0 if either string is empty.

    Thresholds used by the engine:
      ≥ 0.50 → same memory (REINFORCED or UPDATED depending on content delta)
      ≥ 0.25 → related but distinct (no event, independent memories)
      < 0.25 → unrelated
    """
    def tokenise(s: str) -> set[str]:
        return set(re.sub(r"[^\w\s]", "", s.lower()).split())

    words_a = tokenise(a)
    words_b = tokenise(b)

    if not words_a or not words_b:
        return 0.0

    return len(words_a & words_b) / len(words_a | words_b)


# ── Contradiction detection ───────────────────────────────────────────────

def is_contradiction(existing: str, incoming: str) -> bool:
    """
    Return True if incoming plausibly negates existing.

    Heuristic: incoming contains a negation word AND shares enough
    content words with existing (similarity ≥ 0.25).
    This is intentionally conservative — false negatives are safer
    than falsely marking real memories as conflicting.
    """
    incoming_lower = incoming.lower()
    has_negation = any(neg in incoming_lower for neg in _NEGATION_WORDS)
    if not has_negation:
        return False

    return text_similarity(existing, incoming) >= 0.25
