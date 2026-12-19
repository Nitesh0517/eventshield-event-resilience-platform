# EVENTSHIELD

**Intelligent Event Resilience and Failure Simulation Platform**

> Prepare for the Unexpected. Protect Every Event.

EVENTSHIELD models an event's venue, infrastructure, resources, participants, activities and directed
dependencies as a live **3D digital twin** and **NetworkX dependency graph**. Organisers can trigger
single or simultaneous outages before event day, observe cascading impacts, run automated stress
tests, validate recovery plans, optimise schedules and export executive PDF reports.

Built for **HACKDAY 2.0** by **Nitesh Kumar Barnwal** (`Nitesh0517`).

---

## Implemented Architecture

- **Backend (`backend/`)**: Python, FastAPI, SQLAlchemy 2.x, Pydantic v2, NetworkX, NumPy, Pandas, PyJWT, Alembic config, SQLite (with `PRAGMA foreign_keys=ON`) + PostgreSQL compatibility.
  - **8 service engines**: `dependency_engine`, `resource_engine`, `scheduling_engine`, `simulation_engine`, `recovery_engine`, `scoring_engine`, `stress_test_engine`, `ai_engine`.
  - **31 passing pytest checks** covering auth, security, CRUD, cascades, duration exhaustion, stress testing, recovery plans, scheduling conflicts, venue uploads, and AI fallback.
- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, TanStack Query, Zustand, Axios, React Hook Form, Zod, Lucide React, Recharts, React Flow (`@xyflow/react`), Three.js, React Three Fiber, Drei, jsPDF.
- **Optional AI**: Official `google-genai` SDK via `EVENTSHIELD_GEMINI_API_KEY`. Every core engine works 100% deterministically offline when no API key is configured.
- **DevOps**: Dockerfiles, `docker-compose.yml`, `.dockerignore`, and GitHub Actions CI (`.github/workflows/ci.yml`).

## Pages Implemented

- **Public**: Landing Page (interactive schematic preview), Login, Registration, Demo Access (`TECHFEST 2027`), About.
- **Command Centre (`/app/*`)**: Overview Dashboard, My Events, Create Event (with optional Gemini NL extractor), Event Details & Participant Roster, 2D Venue Studio (drag/drop, resize, rotate, snap, undo/redo, PNG/JPG/PDF floor-plan reference upload), Interactive 3D Digital Twin (multi-floor exploded view, conduits, live fault overlays), Resource Intelligence (unit-safe totals), Dependency Intelligence (React Flow + SPOFs + cycles + critical paths), Simulation Lab (duration-aware cascades), Automated Stress Testing (heatmap matrix & vulnerability ranking), Recovery Planner (validation & apply workflow), Schedule Optimiser (Original / Disrupted / Revised + conflict detection), Analytics (Recharts), PDF Reports (jsPDF), Profile, Settings.

## Quick Start

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```
OpenAPI docs: http://127.0.0.1:8000/docs

### 2. Frontend
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```
App: http://127.0.0.1:5173 — click **Try Demo** to launch **TECHFEST 2027** (fictional demo data).

### 3. Docker Compose
```bash
docker compose up --build
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Database Schema](docs/DATABASE.md)
- [Simulation Engine](docs/SIMULATION_ENGINE.md)
- [3D Digital Twin & Venue Studio](docs/DIGITAL_TWIN.md)
- [Optional Gemini AI Integration](docs/AI_INTEGRATION.md)
- [Setup Guide](docs/SETUP.md)

## Responsible Use

Resilience scores and simulation outputs are deterministic illustrative planning aids, **not** certified safety predictions. Always retain real emergency plans and qualified staff. All seeded `TECHFEST 2027` data is fictional.
