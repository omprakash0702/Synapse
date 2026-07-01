"""
MemoryClassifier — converts raw text strings into typed, scored
ExtractedMemory objects.

The classifier has one job: apply the stateless rules from rules.py
to produce a fully formed ExtractedMemory.  It does not talk to the
LLM, does not touch the database, and has no mutable state.

Input  → list of candidate strings (from MemoryExtractor)
Output → list of ExtractedMemory (ready for the engine)

existing_texts is passed in so the classifier can factor in repetition
count when scoring importance and confidence.
"""

import uuid

from app.cognition.models import ExtractedMemory, MemoryType
from app.cognition import rules


class MemoryClassifier:
    """
    Classifies and scores a list of raw text strings.

    classify_all() is the main entry point; classify_one() is exposed
    so individual memories can be scored in unit tests without a full list.
    """

    def classify_all(
        self,
        candidates: list[str],
        existing_texts: list[str] | None = None,
        source_message_id: uuid.UUID | None = None,
    ) -> tuple[list[ExtractedMemory], int]:
        """
        Classify every candidate, returning (results, skipped_count).

        Filler candidates are silently dropped; skipped_count records how many.
        existing_texts is used to calculate repetition count for each candidate.
        """
        existing = existing_texts or []
        classified: list[ExtractedMemory] = []
        skipped = 0

        for text in candidates:
            if rules.is_filler(text):
                skipped += 1
                continue
            repetitions = _count_repetitions(text, existing)
            classified.append(
                self.classify_one(text, repetitions, source_message_id)
            )

        return classified, skipped

    def classify_one(
        self,
        text: str,
        repetitions: int = 0,
        source_message_id: uuid.UUID | None = None,
    ) -> ExtractedMemory:
        """Classify a single text string into an ExtractedMemory."""
        memory_type: MemoryType = rules.classify_type(text)
        importance: int = rules.score_importance(text, repetitions)
        confidence: float = rules.score_confidence(memory_type, repetitions + 1)

        return ExtractedMemory(
            text=text,
            type=memory_type,
            importance=importance,
            confidence=confidence,
            source_message_id=source_message_id,
        )


# ── Internal helpers ──────────────────────────────────────────────────────

def _count_repetitions(text: str, existing_texts: list[str]) -> int:
    """
    Count how many existing memory texts are similar to this one.
    Uses Jaccard similarity ≥ 0.25 as the "related" threshold.
    """
    return sum(
        1 for existing in existing_texts
        if rules.text_similarity(text, existing) >= 0.25
    )
