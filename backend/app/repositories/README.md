# Repositories

Database access layer. Each repository handles one domain table.

Services call repositories. Repositories never call services.

## Pattern

```python
class SessionRepository:
    def __init__(self, db: AsyncSession): ...
    async def create(self, data: ...) -> Session: ...
    async def get_by_id(self, id: UUID) -> Session | None: ...
    async def list_by_user(self, user_id: UUID) -> list[Session]: ...
```

## Files

| File              | Handles                        |
|-------------------|--------------------------------|
| `base.py`         | Generic CRUD helpers           |
| `session_repo.py` | sessions table                 |
| `message_repo.py` | messages table                 |
| `memory_repo.py`  | memory_nodes + graph_edges     |
| `event_repo.py`   | memory_events table            |
