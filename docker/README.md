# Docker

Contains Docker Compose files for running Synapse.

## Files

| File                     | Use                                              |
|--------------------------|--------------------------------------------------|
| `docker-compose.yml`     | Local development — backend + local Postgres     |
| `docker-compose.prod.yml`| Production reference — uses Aurora, no local DB  |

## Local development

```bash
cd docker
docker compose up
```

This starts:
- Backend FastAPI at http://localhost:8000
- PostgreSQL at localhost:5432

The frontend runs separately via `npm run dev` (Vercel handles production).

## Environment

Copy `.env.example` to `.env` in the project root before starting.
