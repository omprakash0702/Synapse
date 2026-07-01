# Services

Business logic layer. Services sit between routes and repositories.

Routes call services. Services call repositories and engines. Services never call other services.

## Files

| File                  | Responsibility                                             |
|-----------------------|------------------------------------------------------------|
| `chat_service.py`     | Handles a user message: calls LLM → Cognition Engine → persists |
| `session_service.py`  | Create and retrieve conversation sessions                  |
| `memory_service.py`   | Query memory nodes and graph edges for a session           |
| `replay_service.py`   | Calls ReplayEngine, returns frames for the replay UI       |
