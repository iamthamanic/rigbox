# Rigbox

Shot-based AI animation workstation for consistent anime and stylized video production with 3D blocking, controlled AI synthesis, and an intuitive frontend.

## Repo structure

```
rigbox/
├── apps/
│   ├── web/          # Vite + React + Babylon.js + Zustand + TanStack Query + shadcn
│   ├── api/          # FastAPI backend (no auth; domain, jobs)
│   ├── worker-blender/
│   ├── worker-comfy/
│   └── worker-postprocess/
├── packages/
│   ├── schemas/      # Shared types / API contracts
│   └── ui/           # Shared UI (optional)
├── infrastructure/
│   ├── docker/       # local, dev, prod compose + nginx
│   └── scripts/
├── e2e/              # Playwright E2E
└── docs/
```

## Quick start

### Prerequisites

- Node 20+, pnpm 9+
- Python 3.10+ (3.12 recommended; API is compatible with 3.9+)
- Docker & Docker Compose (for full stack)

### Local dev (without Docker)

**Backend (API)**

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # set DATABASE_URL, REDIS_URL, etc.
alembic upgrade head
uvicorn src.main:app --reload
```

**Frontend**

```bash
pnpm install
pnpm dev:web
```

**Workers (optional)**

```bash
cd apps/worker-blender && celery -A src.celery_app worker -l info
```

### Full stack with Docker

From repo root (build context must be root):

```bash
docker compose -f infrastructure/docker/local/docker-compose.yml up -d --build
# Frontend: http://localhost:3010
# API: http://localhost:3011
```

No login: open the app and use it directly.

## Environments

| Environment | Path                    | Purpose     |
|-------------|-------------------------|-------------|
| Local      | infrastructure/docker/local  | Development |
| Dev        | infrastructure/docker/dev   | Staging     |
| Prod       | infrastructure/docker/prod  | Production  |

## License

Proprietary / add your license.
