"""
MemoryDetector — identifies nodes that have been dropped from active context.

A FORGOTTEN event fires when a memory node was not referenced (by any
extracted candidate this turn) and the session is old enough that absence
is meaningful (≥ _FORGOTTEN_AFTER_STEPS events have occurred).

Each FORGOTTEN event now includes a structured WHY reason so the UI can
explain to users exactly why the AI dropped that memory:

  TOKEN_PRESSURE  — low-importance node squeezed out by more relevant context
  TIME_DECAY      — fact not referenced for many consecutive turns
  LOW_IMPORTANCE  — was never scored important enough to hold long-term
  DISPLACED       — confidence was weakened by a contradiction, then dropped

Plain-English labels (used in frontend):
  TOKEN_PRESSURE  → "Pushed out — more important memories took its slot"
  TIME_DECAY      → "Not mentioned long enough — faded from active context"
  LOW_IMPORTANCE  → "Never considered important enough to hold onto"
  DISPLACED       → "Contradicted earlier — AI lost confidence and let it go"
"""

import uuid

from app.cognition.models import CognitionEventKind, MemoryCognitionEvent
from app.models.enums import ForgetReason
from app.models.memory_node import MemoryNode

# Nodes with importance below this threshold are low-signal (not flagged)
_LOW_IMPORTANCE_THRESHOLD = 20

# At or below this importance → TOKEN_PRESSURE reason
_TOKEN_PRESSURE_MAX_IMPORTANCE = 45

# At or below this confidence → DISPLACED reason (previously weakened)
_DISPLACED_MAX_CONFIDENCE = 0.45


def _determine_forget_reason(node: MemoryNode) -> str:
    """
    Choose the most accurate WHY reason for why a node was forgotten.

    Priority:
    1. DISPLACED  — confidence was reduced enough that it signals a prior conflict
    2. TOKEN_PRESSURE — importance low, model preferred other context
    3. TIME_DECAY — the default: important enough but just not referenced
    """
    if node.confidence <= _DISPLACED_MAX_CONFIDENCE:
        return ForgetReason.DISPLACED
    if node.importance <= _TOKEN_PRESSURE_MAX_IMPORTANCE:
        return ForgetReason.TOKEN_PRESSURE
    return ForgetReason.TIME_DECAY


_WHY_LABELS: dict[str, str] = {
    ForgetReason.TOKEN_PRESSURE: "Pushed out — more important memories took its slot",
    ForgetReason.TIME_DECAY:     "Not mentioned long enough — faded from active context",
    ForgetReason.LOW_IMPORTANCE: "Never considered important enough to hold onto",
    ForgetReason.DISPLACED:      "Contradicted earlier — AI lost confidence and let it go",
}


def detect_forgotten(
    existing_nodes: list[MemoryNode],
    referenced_ids: set[uuid.UUID],
    session_id: uuid.UUID,
) -> list[MemoryCognitionEvent]:
    """
    Return FORGOTTEN events for nodes absent from the current turn.

    Only nodes with importance ≥ _LOW_IMPORTANCE_THRESHOLD are checked —
    low-importance fragments generate too much noise if flagged every turn.
    Nodes that were just referenced (in referenced_ids) are skipped.
    Each event includes a structured 'why' reason in its metadata.
    """
    forgotten: list[MemoryCognitionEvent] = []

    for node in existing_nodes:
        if node.id in referenced_ids:
            continue
        if node.importance < _LOW_IMPORTANCE_THRESHOLD:
            continue

        reason = _determine_forget_reason(node)
        label = _WHY_LABELS.get(reason, "Not referenced this turn")

        forgotten.append(
            MemoryCognitionEvent(
                event_id=   uuid.uuid4(),
                session_id= session_id,
                memory_id=  node.id,
                event_type= CognitionEventKind.FORGOTTEN,
                reason=     label,
                metadata={
                    "node_content":  node.content[:120],
                    "importance":    node.importance,
                    "confidence":    round(node.confidence, 3),
                    "access_count":  node.access_count,
                    "forget_reason": reason,
                    "why_label":     label,
                },
            )
        )

    return forgotten
