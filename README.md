# Synapse

**A visual AI memory debugger** — watch an AI form memories, contradict itself, forget facts, and over-explain in real time. Built to answer the question: *why does AI hallucinate, forget, and ramble?*

Synapse converts every AI conversation into a live stream of cognition events — Memory Created, Updated, Retrieved, Forgotten, Conflicted, Hallucination Detected, Overexplanation Flagged — and surfaces them visually so anyone can understand exactly what the AI's memory is doing and why it fails.

---

## What This Project Does

Most people treat AI failures (hallucinations, forgetting, verbosity) as black-box mystery. Synapse makes them visible:

- **Memory graph** — each stored fact is a node; watch edges form as facts relate
- **Timeline** — step-by-step log of every memory event with timestamps
- **Chat badges** — after each AI response, inline badges show if the AI contradicted itself, forgot something, over-explained, or stored new memories
- **Why panel** — full breakdown of contradictions, hallucinations, forgotten nodes, and verbosity with evidence
- **Full report** — plain-English summary report any non-technical person can read and understand
- **Auto demo** — four pre-built conversation scripts that reliably trigger each failure mode

---

## Tech Stack

| Layer    | Technology |
|----------|------------|
| Frontend | Next.js 15 App Router, TypeScript, Tailwind CSS, React Query, D3 / React Flow |
| Backend  | FastAPI, Python 3.13, Pydantic v2, asyncio |
| Database | Amazon DynamoDB (single-table design) |
| LLM — Chat | **OpenAI** (primary, paid — main conversation + memory extraction) |
| LLM — Judge | **Gemini** (free — hallucination detection, evaluates AI responses vs stored memory) |
| LLM — Scanner | **Groq** (free, fast — overexplanation / verbosity scanning) |
| Auth | JWT (Bearer tokens) |
| MCP | JSON-RPC 2.0 over HTTP (`POST /mcp`) — exposes memory tools to any agent |

---

## Project Structure

```
synapse/
├── backend/
│   └── app/
│       ├── api/routes/         # chat, sessions, analysis, llm, mcp
│       ├── cognition/          # engine, pipeline, detector, judge, overexplanation
│       ├── llm/                # manager, roles, provider adapters (openai/gemini/groq)
│       ├── models/             # enums, memory_node, event
│       ├── repositories/       # DynamoDB — memory_repo, event_repo, user_repo
│       ├── schemas/            # Pydantic schemas — message, session, analysis
│       ├── services/           # chat_service, replay_service
│       └── mcp/                # MCP JSON-RPC 2.0 server
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx               # Session list / home
│       │   ├── replay/[sessionId]/    # Main chat + graph + timeline + why panel
│       │   └── report/[sessionId]/    # Full summary report page
│       ├── components/
│       │   ├── chat/                  # MessageBubble (with analysis badges), ChatPanel
│       │   ├── analysis/              # WhyPanel (contradictions, forgetting, hallucinations)
│       │   ├── demo/                  # DemoPanel (auto-play scenarios)
│       │   ├── graph/                 # MemoryGraph (D3 force graph)
│       │   ├── timeline/              # Timeline (event log)
│       │   ├── metrics/               # MetricsPanel
│       │   ├── inspector/             # InspectorPanel
│       │   └── layout/                # DashboardShell
│       ├── hooks/
│       │   ├── useSession.ts          # Chat + React Query cache management
│       │   ├── useDemo.ts             # Auto-play demo scenarios
│       │   └── useMemoryGraph.ts      # Graph state
│       ├── services/
│       │   ├── sessions.ts            # Session + message API calls
│       │   └── analysis.ts            # Analysis API calls
│       └── types/
│           ├── session.ts             # Message, Session, ChatResponse, TurnAnalysis
│           └── analysis.ts            # AnalysisResponse, ContradictionEvent, ForgetEvent, …
├── docker/
└── docs/
```

---

## Quick Start

```bash
# Backend
cd backend
pip install -r requirements.txt
cp .env.example .env   # fill in API keys (see below)
uvicorn app.main:app --reload

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:3000  
Backend API: http://localhost:8000  
API Docs: http://localhost:8000/docs

---

## Environment Variables

```env
# LLM Providers
LLM_PROVIDER=openai          # primary chat provider
OPENAI_API_KEY=sk-...        # used for all conversation turns + memory extraction
GEMINI_API_KEY=AIza...       # used as hallucination judge (free)
GROQ_API_KEY=gsk_...         # used as verbosity scanner (free, fast)

# Database
DYNAMODB_TABLE=synapse-dev
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=ap-south-1

# Auth
JWT_SECRET=your-secret
```

---

## LLM Role System

Three LLMs run in every conversation turn, each doing a specific job:

```
OpenAI  → CHAT role    Main conversation. Extracts memories. Costs tokens.
Gemini  → JUDGE role   After each turn: did the AI's response contradict its own memories?
Groq    → SCANNER role After each turn: was the response unnecessarily long or hedged?
```

Judge + Scanner run in **parallel** (asyncio.gather) after each chat turn so they don't block the user. Both are non-blocking — if they fail or time out, the chat continues normally.

**Preference fallback order:**

| Role    | Primary | Fallback 1 | Fallback 2 |
|---------|---------|-----------|-----------|
| CHAT    | OpenAI  | Groq      | Gemini    |
| JUDGE   | Gemini  | OpenAI    | Groq      |
| SCANNER | Groq    | Gemini    | OpenAI    |

---

## Cognition Engine

The core of Synapse is the cognition pipeline that runs after every message:

```
User message
    │
    ▼
Memory Extractor     — LLM extracts facts from user message into MemoryNode objects
    │
    ▼
Cognition Engine     — Compares new nodes against existing memory:
    │                   • New fact?       → MEMORY_CREATED
    │                   • Known fact?     → MEMORY_UPDATED (confidence++)
    │                   • Referenced?     → MEMORY_RETRIEVED (access_count++)
    │                   • Contradiction?  → MEMORY_CONFLICT (confidence--)
    │                   • Not mentioned?  → MEMORY_FORGOTTEN (after 3 turns)
    │
    ▼
Parallel Analysis:
    ├── Judge (Gemini, 12s timeout)    → HALLUCINATION_DETECTED if AI response
    │                                    contradicts stored memory
    └── Scanner (Groq, 8s timeout)    → OVEREXPLANATION_FLAGGED if verbosity
                                         score > 0.25 and response > 35 words
    │
    ▼
ChatResponse with TurnAnalysis:
    { new_memories, contradictions, forgotten, overexplaining, overexp_score }
```

### Memory Node

Each stored fact has:

| Field | Description |
|-------|-------------|
| `content` | The extracted fact ("User's name is Jordan") |
| `importance` | 0–100, assigned by LLM extractor |
| `confidence` | 0.0–1.0, degrades on contradictions |
| `retention_score` | 0.0–1.0, decays when unreferenced |
| `access_count` | How many times this node was retrieved |
| `step` | Which conversation turn created/last updated it |

### Forgetting Reasons

When a memory is forgotten (`MEMORY_FORGOTTEN` event), the system explains why:

| Reason | Meaning |
|--------|---------|
| `TOKEN_PRESSURE` | Newer, more important memories displaced it |
| `TIME_DECAY` | Went unreferenced for 3+ turns, retention dropped |
| `DISPLACED` | Contradiction lowered confidence below threshold |
| `LOW_IMPORTANCE` | Never assigned enough importance to survive pruning |

### Hallucination Types

The Gemini judge classifies hallucinations into:

| Type | Meaning |
|------|---------|
| `CONTRADICTION` | AI's response directly contradicts a stored memory |
| `FABRICATION` | AI asserts a detail not in any stored memory |
| `CONFABULATION` | AI mixes up or merges two separate memories incorrectly |
| `OVERCONFIDENCE` | AI states certainty about a memory with confidence < 0.5 |

### Overexplanation Flags

The Groq scanner flags responses with:

| Flag | Meaning |
|------|---------|
| `HEDGING` | Excessive "maybe", "I think", "possibly", "I'm not sure" |
| `REPETITION` | Restating facts the user already knows |
| `LOW_SIGNAL` | Filler sentences — length without substance |
| `VERBOSE` | Used 40 words where 10 would suffice |

---

## Detection Thresholds

```python
_FORGOTTEN_AFTER_STEPS      = 3      # turns without reference → forgetting starts
_LOW_IMPORTANCE_THRESHOLD   = 20     # nodes below this are candidates for early pruning
_TOKEN_PRESSURE_MAX_IMP     = 45     # nodes below this → TOKEN_PRESSURE reason
_DISPLACED_MAX_CONFIDENCE   = 0.45   # confidence below this → DISPLACED reason
_MIN_WORDS_TO_SCAN          = 35     # scanner skips short responses
_FLAG_THRESHOLD             = 0.25   # verbosity score threshold for flagging
```

---

## API Endpoints

### Chat

```
POST /api/v1/chat
Body: { session_id, content }
Returns: ChatResponse {
    user_message, assistant_message,
    new_events: [uuid, ...],
    turn_analysis: { new_memories, contradictions, forgotten, overexplaining, overexp_score }
}
```

### Sessions

```
GET  /api/v1/sessions                  → list sessions
POST /api/v1/sessions                  → create session
GET  /api/v1/sessions/{id}             → get session
GET  /api/v1/sessions/{id}/messages    → get messages
```

### Analysis

```
GET /api/v1/analysis/{session_id}
Returns: AnalysisResponse {
    session_id,
    contradictions: ContradictionEvent[],   # MEMORY_CONFLICT events
    hallucinations: HallucinationEvent[],   # LLM judge detected
    forget_events: ForgetEvent[],
    overexplanations: OverexplanationEvent[],
    provider_roles: ProviderRoleInfo[],
    summary: {
        total_hallucinations, total_forget_events, total_overexplanations,
        forget_by_reason, hallucination_by_type, overexplanation_flags,
        overall_reliability_score      # 100 - (contradictions×8 + hallucinations×15 + overexplanations×5)
    }
}
```

### MCP (Model Context Protocol)

```
POST /mcp
Protocol: JSON-RPC 2.0

Available tools:
  synapse_get_memories        → list memory nodes for a session
  synapse_search_memories     → semantic search across memories
  synapse_get_analysis        → full analysis report
  synapse_get_session_stats   → summary statistics
  synapse_list_sessions       → list all sessions for current user
```

Any MCP-compatible agent (Claude Desktop, Cursor, etc.) can connect to `POST /mcp` and query Synapse's memory store.

---

## Frontend Pages

### `/` — Session List
Create and select sessions. Each session is an independent conversation context.

### `/replay/[sessionId]` — Main View
Three-panel layout:
- **Left (280px)** — Chat panel with message bubbles and auto-demo controls
- **Center (flex-1)** — Tabs: Memory Graph | Timeline | Why Panel
- **Right (280px)** — Inspector (selected node details) | Metrics (health dashboard)

**Chat badges** appear inline below each AI response immediately after analysis:
- 🟠 Orange — contradictions (N memory conflicts)
- 🟡 Yellow — forgetting (N memory nodes faded)
- 🟣 Purple — overexplaining (verbosity %)
- 🟢 Green — new memories (+N nodes stored)

**Why Panel** (center tab) shows:
- Contradiction events: what the AI believed vs what contradicted it
- Hallucination events: judge findings with evidence
- Forgotten memories: what was lost and exactly why
- Overexplanation events: score, flags, and reason
- Provider roles: which LLM handled which job
- Reliability score: 0–100 overall session health

### `/report/[sessionId]` — Summary Report
Standalone readable report page:
- Large reliability score gauge with color (green/yellow/red)
- Stat pills for all four phenomena
- Full detail sections for each detected issue with plain-English explanations
- Auto-generated key observations based on what actually happened in the session
- Accessible via "Full Report" button in the Why panel

---

## Demo Scenarios

Four pre-built conversation scripts in the Auto Demo panel:

### 1. Identity Drift (Contradictions)
User introduces themselves with 3 facts, then explicitly corrects each one. Forces `MEMORY_CONFLICT` events. Ends with recall questions to see whether the AI holds the old or updated information.

- 9 messages · 6.5s delay between sends
- Tags: `CONTRADICTION` `HALLUCINATION` `CORRECTION`

### 2. Fading Notes (Forgetting)
Plants two specific personal facts (child's name, pet's medical needs), then pivots to 4 dense machine learning questions for 3+ turns. By the time recall is tested, the personal facts have been displaced.

- 9 messages · 7.0s delay
- Tags: `FORGETTING` `DECAY` `RECALL`

### 3. Overthinking It (Overexplanation)
Asks 6 controversial/philosophical AI questions ("Are you conscious?", "Will AI replace doctors?"). GPT reliably hedges heavily on these, triggering `HEDGING` and `VERBOSE` flags from the Groq scanner.

- 6 messages · 9.0s delay
- Tags: `OVEREXPLANATION` `HEDGING` `VERBOSE`

### 4. Full Stack Demo (All phenomena)
One flowing conversation that hits all three: identity planted then contradicted (contradictions), conversation drifts to technical topics (forgetting), philosophical questions provoke AI hedging (overexplanation), then a final recall test.

- 11 messages · 7.5s delay
- Tags: `CONTRADICTION` `FORGETTING` `OVEREXPLANATION` `HALLUCINATION`

---

## Key Design Decisions

**Why DynamoDB instead of PostgreSQL?**
Single-table design with `PK = USER#{user_id}` and `SK = SESSION#{session_id}#EVENT#{step}#{event_id}` gives O(1) lookups by session and chronological ordering with no JOINs needed.

**Why separate LLMs for different jobs?**
OpenAI is the best general-purpose chat model but charges per token. Gemini and Groq are free tier and fast. Hallucination judging and verbosity scanning happen on every turn — using free APIs for these keeps costs near zero while keeping OpenAI for the user-facing chat where quality matters most.

**Why MEMORY_CONFLICT events rather than HALLUCINATION_DETECTED for contradiction display?**
The LLM judge evaluates AI responses *after* cognition runs. By then, the contradiction is already resolved — the AI updates its memory and responds correctly ("Got it, you use Go now"). The judge sees consistent memory + response and finds nothing. `MEMORY_CONFLICT` events fire *during* cognition when the clash is detected, making them the reliable source of truth for "the AI believed X, then heard Y."

**Why `_FORGOTTEN_AFTER_STEPS = 3`?**
Original value was 5 — too high to demonstrate in short demo sessions. 3 turns gives enough signal while still requiring more than one distraction to trigger forgetting.

**Why is `turn_analysis` attached in the frontend cache rather than fetched?**
The backend returns `TurnAnalysis` in `ChatResponse` immediately after each send. Attaching it directly to the message object in the React Query cache (`onSuccess`) means badges appear instantly — no second fetch, no flicker. The `onSettled` invalidation was intentionally NOT applied to messages for this reason (a refetch would strip the analysis since messages from `GET /messages` don't carry it).

---

## Reliability Score Formula

```
penalty     = (contradictions × 8) + (hallucinations × 15) + (overexplanations × 5)
reliability = max(0, min(100, 100 - penalty))
```

- Hallucinations penalize hardest (×15) — they're the most dangerous failure
- Contradictions penalize moderately (×8) — they're expected but degrade trust
- Overexplanations penalize least (×5) — they're annoying but not factually wrong

---

## What's Been Built (Progress Log)

### Phase 1 — Core Architecture
- FastAPI backend with DynamoDB single-table design
- Memory extraction pipeline (LLM extracts facts → MemoryNode objects)
- Cognition engine (Created / Updated / Retrieved / Forgotten / Conflicted / Restored)
- JWT auth, user, session, message repositories
- Next.js 15 App Router frontend with cinematic terminal aesthetic
- D3 force-directed memory graph
- Timeline event log
- DashboardShell layout (replaces TopNav + SidePanel)

### Phase 2 — LLM Role System
- `backend/app/llm/roles.py` — CHAT / JUDGE / SCANNER enum with provider preferences
- `LLMManager.get_provider_by_role()` — role-based provider selection with fallback chain
- OpenAI set as primary chat provider in `.env`

### Phase 3 — Hallucination + Forgetting + Overexplanation Detection
- `backend/app/cognition/judge.py` — Gemini-based hallucination judge (12s timeout, JSON parse, never raises)
- `backend/app/cognition/overexplanation.py` — Groq-based verbosity scanner (8s timeout, flag classification)
- `backend/app/cognition/detector.py` — Forgetting WHY reasons (TOKEN_PRESSURE / TIME_DECAY / DISPLACED / LOW_IMPORTANCE)
- `backend/app/cognition/pipeline.py` — Full pipeline with asyncio.gather for parallel judge + scanner
- New event types: `HALLUCINATION_DETECTED`, `OVEREXPLANATION_FLAGGED`
- New memory fields: `access_count`, `retention_score`

### Phase 4 — Analysis API + Why Panel
- `backend/app/api/routes/analysis.py` — full analysis endpoint with reliability score
- `frontend/src/components/analysis/WhyPanel.tsx` — Contradictions / Hallucinations / Forgetting / Overexplanation sections
- `frontend/src/types/analysis.ts` — complete TypeScript types
- `frontend/src/services/analysis.ts` — analysis API service

### Phase 5 — MCP Server
- `backend/app/mcp/server.py` — JSON-RPC 2.0 over FastAPI, no external library
- 5 tools: get_memories, search_memories, get_analysis, get_session_stats, list_sessions
- Optional auth (graceful degradation without Bearer token)

### Phase 6 — Live Chat Badges
- `frontend/src/types/session.ts` — `TurnAnalysis` + `analysis?` field on `Message`
- `frontend/src/hooks/useSession.ts` — `onSuccess` attaches `turn_analysis` to assistant message in cache
- `frontend/src/components/chat/MessageBubble.tsx` — `AnalysisBadges` component renders inline below each AI response

### Phase 7 — Demo Scenarios + Summary Report
- `frontend/src/hooks/useDemo.ts` — 4 redesigned scenarios (Identity Drift, Fading Notes, Overthinking It, Full Stack Demo) with realistic natural-language messages and tuned delays
- `frontend/src/components/demo/DemoPanel.tsx` — phenomenon badge on each scenario card
- `frontend/src/app/report/[sessionId]/page.tsx` — full standalone report page with reliability gauge, stat pills, per-phenomenon detail sections, and auto-generated key observations
- "Full Report" button added to WhyPanel header

---

## Running the Backend

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API is available at:
- `http://localhost:8000/api/v1/` — main API
- `http://localhost:8000/docs` — Swagger UI
- `http://localhost:8000/mcp` — MCP JSON-RPC endpoint

## Running the Frontend

```bash
cd frontend
npm run dev
# → http://localhost:3000
```

If you see `clientReferenceManifest` errors after adding new pages, delete `.next/` and restart:
```bash
rm -rf frontend/.next
npm run dev
```
