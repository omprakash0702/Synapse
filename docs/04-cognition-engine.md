# Cognition Engine

## Responsibility

Convert conversations into structured cognition events.
Every cognition event is stored as an immutable DynamoDB item.
The replay engine reconstructs AI cognition by reading ordered events within a session partition.

---

## Responsibilities

- Extract memories
- Update memories
- Detect conflicts
- Detect forgotten memories
- Generate replay events

---

## Event Types

Memory Created

Memory Updated

Memory Retrieved

Memory Forgotten

Memory Conflict

Memory Restored

---

## Output

The engine produces ordered events that are later visualized by the Replay Engine.

---

## Principles

Everything is treated as an event.

Nothing is overwritten.

History is preserved.