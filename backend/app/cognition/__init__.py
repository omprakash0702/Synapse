"""
Cognition Engine package.

External callers (ChatService) import from here:

    from app.cognition.pipeline import process_turn
    from app.cognition.models import MemoryProcessingResult, MemoryType

Never import CognitionEngine or MemoryExtractor directly in service code —
use process_turn() to keep the composition boundary clear.
"""
