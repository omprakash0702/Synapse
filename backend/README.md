# Backend

FastAPI backend for Synapse.

## Structure

```
backend/
├── app/
│   ├── main.py             Entry point — creates the FastAPI app, registers routers
│   ├── api/                HTTP layer — routers and dependency injection
│   │   ├── routes/         One file per resource (chat, sessions, timeline, graph, events)
│   │   └── dependencies.py Shared FastAPI deps (DB session, current user, LLM provider)
│   ├── core/               App-wide config and JWT security
│   ├── cognition/          Cognition Engine — extracts memory events from conversations
│   ├── replay/             Replay Engine — builds timelines and playback frames
│   ├── llm/                LLM adapter layer — swap providers without touching business logic
│   ├── models/             SQLAlchemy ORM table definitions
│   ├── schemas/            Pydantic v2 request/response schemas
│   ├── repositories/       Database access — one repo per table/domain
│   ├── services/           Business logic — orchestrates repos and engines
│   └── db/                 SQLAlchemy engine and session factory
├── alembic/                Database migrations
└── tests/                  Unit and API tests
```

## Running locally

```bash
# From project root
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Apply migrations
alembic upgrade head

# Start server
uvicorn app.main:app --reload
```

API docs available at http://localhost:8000/docs
