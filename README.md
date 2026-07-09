# AI-First CRM — HCP Log Interaction Module

A "Log Interaction" screen for a Healthcare Professional (HCP) CRM, built for pharma field
representatives. Reps can log interactions either through a **structured form** or a
**conversational AI chat panel**, backed by a LangGraph agent running on Groq.

![Log HCP Interaction screen](docs/screenshot-reference.png)

## Architecture

```
frontend (React + Redux)  <-->  backend (FastAPI)  <-->  LangGraph agent (Groq LLM)
                                       |
                                  Postgres / MySQL / SQLite
```

- **Frontend**: React + Redux Toolkit, Google Inter font, calls the backend via `/api` (proxied by Vite in dev).
- **Backend**: FastAPI exposing CRUD endpoints for interactions plus a single `/chat` endpoint
  that hands the message off to the LangGraph agent.
- **AI Agent**: A LangGraph `StateGraph` with a router node (LLM-based intent classification +
  argument extraction) that dispatches to one of 5 tool nodes.
- **LLM**: Groq `gemma2-9b-it` (configurable to `llama-3.3-70b-versatile` via `.env`).
- **Database**: SQLAlchemy ORM — defaults to SQLite for zero-setup local dev, swap the
  `DATABASE_URL` in `.env` to point at Postgres or MySQL (see `.env.example`).

## The LangGraph Agent

The agent's job is to turn unstructured rep input ("Met Dr. Smith, discussed Product X
efficacy, positive sentiment, shared brochure") into structured CRM actions, without the rep
having to fill out the form manually. A single router node classifies the message and extracts
arguments in one LLM call (JSON mode), then routes to the matching tool node.

**5 tools:**

1. **`log_interaction`** *(required)* — Parses free text (via the LLM) into an HCP name,
   interaction type, topics, sentiment, outcomes, and follow-ups, then creates a new row in
   the `interactions` table.
2. **`edit_interaction`** *(required)* — Locates an existing interaction (by id or HCP name) and
   patches a specific field with a new value.
3. **`search_interactions`** — Looks up past interactions by HCP name and/or keyword, returning
   a short summary of matches.
4. **`suggest_followups`** — Given context about an interaction, asks the LLM for 2–3 concrete
   next-step suggestions (e.g. "Schedule follow-up meeting in 2 weeks").
5. **`summarize_voice_note`** — Takes a raw transcript (e.g. from a dictated voice note) and
   asks the LLM to summarize it into Topics / Sentiment / Outcomes.

## Running locally

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate   # or venv\Scripts\activate on Windows
pip install -r requirements.txt
cp .env.example .env      # then add your GROQ_API_KEY
uvicorn app.main:app --reload --port 8000
```

API docs available at `http://localhost:8000/docs`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Opens at `http://localhost:5173`, proxying `/api/*` requests to `http://localhost:8000`.

### Getting a Groq API key

1. Sign up at https://console.groq.com
2. Create a new API key
3. Paste it into `backend/.env` as `GROQ_API_KEY`

## Project structure

```
backend/
  app/
    main.py        # FastAPI app: CRUD + /chat endpoint
    agent.py        # LangGraph agent, router node, 5 tool nodes
    models.py        # SQLAlchemy Interaction model
    schemas.py       # Pydantic request/response schemas
    database.py       # DB engine/session setup
  requirements.txt
  .env.example
frontend/
  src/
    App.jsx
    components/
      LogInteractionForm.jsx   # structured form (left panel)
      AIAssistantPanel.jsx     # chat panel (right panel)
    store/
      interactionsSlice.js    # Redux slice for form state + save thunk
      chatSlice.js         # Redux slice for chat messages + send thunk
    api/client.js          # fetch wrapper for backend calls
  package.json
```

## Design notes / assumptions

- The DB defaults to SQLite purely so the project runs with zero external setup; switching to
  Postgres/MySQL is a one-line change to `DATABASE_URL` since the app uses SQLAlchemy.
- The router node does intent classification + argument extraction in a single LLM call (rather
  than separate calls) to keep latency and token usage low, matching a real production
  constraint for a chat-driven CRM tool.
- Sentiment is treated as a first-class field since it's central to the "Observed/Inferred HCP
  Sentiment" requirement in the reference screen.
