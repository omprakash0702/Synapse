# Cognition Engine

The Cognition Engine is the core of Synapse.

It converts a raw conversation (user messages + AI responses) into a structured list of memory events that can be replayed and visualized.

## Responsibilities

- **Extractor** — prompts the LLM to identify what was remembered, updated, or forgotten
- **Detector** — compares new memory state to prior state to find conflicts and forgotten nodes
- **Events** — defines the six event types: Created, Updated, Retrieved, Forgotten, Conflict, Restored
- **Engine** — orchestrates extractor + detector, produces an ordered event list

## Event Types

| Event            | Meaning                                          |
|------------------|--------------------------------------------------|
| MEMORY_CREATED   | A new fact was stored for the first time         |
| MEMORY_UPDATED   | An existing fact was revised                     |
| MEMORY_RETRIEVED | A stored fact was actively used in a response    |
| MEMORY_FORGOTTEN | A fact was not retrieved and likely dropped      |
| MEMORY_CONFLICT  | Two facts contradict each other                  |
| MEMORY_RESTORED  | A previously forgotten fact was recalled again   |

## Principle

Nothing is overwritten. Every change is recorded as a new event. History is always preserved.
