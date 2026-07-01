"""
Shared enums for database models.

Stored as plain strings in the DB (not PostgreSQL native enums) so that
adding new event types never requires a migration that locks the table.
"""

from enum import Enum


class CognitionEventType(str, Enum):
    """All event types the Cognition Engine and analysis layer can produce."""
    # Core memory lifecycle
    MEMORY_CREATED          = "MEMORY_CREATED"
    MEMORY_UPDATED          = "MEMORY_UPDATED"
    MEMORY_RETRIEVED        = "MEMORY_RETRIEVED"
    MEMORY_FORGOTTEN        = "MEMORY_FORGOTTEN"
    MEMORY_CONFLICT         = "MEMORY_CONFLICT"
    MEMORY_RESTORED         = "MEMORY_RESTORED"
    # Analysis layer (generated after-the-fact by judge/scanner)
    HALLUCINATION_DETECTED  = "HALLUCINATION_DETECTED"
    OVEREXPLANATION_FLAGGED = "OVEREXPLANATION_FLAGGED"


class ForgetReason(str, Enum):
    """Why a memory was forgotten — stored in MEMORY_FORGOTTEN event_data."""
    TOKEN_PRESSURE = "TOKEN_PRESSURE"   # low importance, squeezed out by context limits
    TIME_DECAY     = "TIME_DECAY"       # not referenced for many conversation turns
    LOW_IMPORTANCE = "LOW_IMPORTANCE"   # was never scored important enough to hold
    DISPLACED      = "DISPLACED"        # contradicted + weakened, then dropped


class HallucinationType(str, Enum):
    """Classification of detected hallucination — stored in event_data."""
    CONTRADICTION  = "CONTRADICTION"   # contradicts a stored memory
    FABRICATION    = "FABRICATION"     # invented detail not in any memory
    CONFABULATION  = "CONFABULATION"   # mixed up / combined different memories
    OVERCONFIDENCE = "OVERCONFIDENCE"  # claimed certainty about a low-confidence memory
    NONE           = "NONE"


class OverexplanationFlag(str, Enum):
    """Types of overexplanation pattern — stored in event_data flags list."""
    HEDGING    = "HEDGING"    # excessive uncertainty phrases
    REPETITION = "REPETITION" # repeating facts the user already knows
    LOW_SIGNAL = "LOW_SIGNAL" # filler that adds length but no information
    VERBOSE    = "VERBOSE"    # complex wording where simple would work


class MessageRole(str, Enum):
    """Who sent a message in a conversation."""
    USER      = "user"
    ASSISTANT = "assistant"
