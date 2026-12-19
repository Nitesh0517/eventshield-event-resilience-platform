# EVENTSHIELD

**Intelligent Event Resilience and Failure Simulation Platform**

> Your event should be ready for the unexpected.

EVENTSHIELD models an event's infrastructure, resources, activities and their dependencies as a
digital twin. Organisers can disable a critical resource before the event and see what happens:
which activities are affected, how the failure cascades, where resource gaps are, and which
recovery actions and schedule changes can restore operations.

Built for **HACKDAY 2.0** by **Nitesh Kumar Barnwal** (`Nitesh0517`).

---

## The problem

Event plans assume that power, internet, water, food, staff and rooms will be available. Real
events depend on connected systems. One failed resource creates secondary disruptions that are
hard to see in a normal checklist. Conventional event tools manage registration, ticketing and
schedules. They do not simulate cascading operational failures before the event day.

## The solution

EVENTSHIELD turns planning into a resilience simulation:

```
PLAN -> MODEL -> SIMULATE -> ANALYSE -> RECOVER -> OPTIMISE
```

Three linked engines do the work:

| Engine | What it does |
| --- | --- |
| **Event Dependency Engine** | Builds a directed graph of resources and activities (NetworkX). Finds direct and indirect impact, critical dependencies and single points of failure. |
| **Resource Gap Prediction Engine** | Compares expected demand with available quantities using transparent formulas. Shows required, available, shortage, utilisation and suggested additions. |
| **Dynamic Scheduling Engine** | Relocates or re-times affected activities with a constraint-based, priority-first search. Shows original and revised schedules with a reason for every change. |

Two supporting engines close the loop: the **Recovery Planner** (rule-based recommendations with
priority, required resources, expected impact and reason) and the **Resilience Score** (transparent,
weighted, illustrative metric).

## Key features

- **Live cascading failure simulation** with animated dependency graph, severity and duration controls
- **Recovery actions** such as activating a backup generator, then re-running to compare results
- **Scenario comparison** and saved simulation history
- **Resource intelligence** charts: availability, demand, shortage, utilisation, criticality
- **Digital twin** of the venue: stages, rooms, registration, food area, technical nodes and edges
- **Intelligent recovery planner** with an original vs revised schedule
- **Analytics and PDF reports** generated in the browser
- **Demo access** with the fictional **TECHFEST 2027** event

## Screenshots

Screenshots are stored in `docs/screenshots/` after a capture run. See `docs/SETUP_GUIDE.md`.

## Architecture

```
eventshield-event-resilience-platform/
├── backend/          FastAPI + SQLAlchemy + NetworkX (Python)
│   ├── app/
│   │   ├── models/       SQLAlchemy entities
│   │   ├── schemas/      Pydantic v2 request/response models
│   │   ├── routers/      REST endpoints
│   │   ├── services/     dependency, resource, scheduling, simulation, recovery, scoring engines
│   │   └── main.py
│   └── tests/        Pytest suite
├── frontend/         React 18 + TypeScript + Vite + Tailwind + React Flow + Recharts
└── docs/             Project, architecture, API, database, simulation, setup and testing docs
```

More detail: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

## Technology stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide React, React Flow, jsPDF
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy, SQLite, NetworkX, PyJWT, Pytest
- **DevOps:** Git, GitHub, Docker, environment variables

## Run locally

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # Windows (use cp on macOS/Linux)
uvicorn app.main:app --reload --port 8000
```

API docs: http://127.0.0.1:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
copy .env.example .env               # Windows (use cp on macOS/Linux)
npm run dev
```

App: http://127.0.0.1:5173

### 3. Demo access

On first start, the backend seeds a fictional demo account and the **TECHFEST 2027** event.
Open the app, click **Try the live demo**, or use the seeded credentials shown in
[`docs/SETUP_GUIDE.md`](docs/SETUP_GUIDE.md).

## Demo scenario: TECHFEST 2027

1. Sign in with demo access (or register a new account).
2. Open **Digital Twin** and study the dependency graph.
3. Go to **Simulation Lab** and run the **Main electricity failure** scenario.
4. See the cascade: lighting, sound, projectors and registration are affected.
5. Activate the **Backup generator** recovery action and run again.
6. Compare the resilience score before and after recovery.
7. Open **Recovery Planner** to see the plan and the revised schedule.
8. Export the report from **Analytics**.

All demo data is fictional.

## Documentation

- [Project overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Simulation engine](docs/SIMULATION_ENGINE.md)
- [Setup guide](docs/SETUP_GUIDE.md)
- [Testing report](docs/TESTING_REPORT.md)

## Team

| Name | Role |
| --- | --- |
| Nitesh Kumar Barnwal (`Nitesh0517`) | Full-stack development, simulation engines, UI/UX, documentation |

## Limitations and responsible use

- Simulations use defined rules and configured data. They are **not** certified safety predictions
  and do not guarantee real-world safety. Always keep real emergency plans and qualified staff.
- The resilience score is an illustrative project metric, not a validated standard.
- Demo data is fictional.
- AI providers are optional. The core is fully deterministic and works offline from external APIs.

## Future scope

- 3D venue walkthrough with React Three Fiber
- Multi-venue and multi-day events
- Live sensor and incident feeds
- Import of real venue CAD floor plans
- Optional LLM explanations for reports (deterministic fallback stays)
- Team roles and audit trail
