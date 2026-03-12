# Rigbox

Shot-based AI animation workstation for consistent anime and stylized video production with 3D blocking, controlled AI synthesis, and an intuitive frontend.

---

## Was bisher umgesetzt wurde

### Engine-Anbindung (Header-Dropdown „Engine“)

- **Blender**  
  Status vom Celery-Worker (Redis); „Einstellungen“ öffnet Modal mit Verbindung über Celery-Worker oder Worker-URL. „Worker starten“ richtet Redis (Docker), venv und worker-blender ein und sucht lokal nach Blender.

- **ComfyUI**  
  URL konfigurierbar (z. B. `http://localhost:8000` für ComfyUI Desktop, `http://localhost:8188` für Standard-Installation). „Verbindung testen“ prüft Erreichbarkeit. Gespeichert in `localStorage` (Key: `rigbox_settings`).

- **Meshy**  
  Optionaler API-Key für Meshy (Text-/Image-to-3D). Im gleichen Dropdown: Status „API-Key gesetzt“ / „Nicht konfiguriert“, Modal zum Eintragen des Keys. Hinweis: API-Zugriff erfordert Meshy Pro.

### Free ComfyUI Hosts (im ComfyUI-Modal)

Unter dem Button „Verbindung testen“: aufklappbarer Bereich **„Free ComfyUI Hosts“** mit:

- **Saturn Cloud** – Link zum Template [camenduru/comfyui-saturncloud](https://github.com/camenduru/comfyui-saturncloud), Kurzanleitung (Account, Template starten, ComfyUI-URL kopieren, in Rigbox eintragen). 150 h/Monat kostenlos (Free-Tier kann eingeschränkt sein).
- **Kaggle** – Link zum Notebook [Easy Run ComfyUI with GUI on Kaggle](https://www.kaggle.com/code/anhoangvo/easy-run-comfyui-with-gui-on-kaggle), Kurzanleitung (Account, Accelerator auf GPU, Run All, URL aus Ausgabe in Rigbox eintragen). Ca. 30 h GPU/Woche kostenlos.

Weitere Optionen (ohne Integration): ComfyAI.run (Free-Tier im Browser), RunPod/SimplePod (Pay-per-Use).

### ComfyUI-Workflow: 2D→3D

- **Backend (API)**  
  - `POST /api/engine/comfy/run-workflow`  
    Body: `comfy_url`, `workflow_id` (Default: `2d_to_3d`), optional `inputs: { image_url }`.  
  - Lädt Bild von `image_url`, lädt es zu ComfyUI hoch, lädt Workflow-JSON aus dem Repo, injiziert den Bild-Dateinamen in den ersten **LoadImage**-Node, sendet den Workflow an ComfyUI (`/prompt`), wartet auf Abschluss (`/history/{prompt_id}`), liefert Ausgabe-URLs (z. B. `/view?filename=...`) zurück.
  - ComfyUI-Client: `apps/api/src/engine/comfy_client.py` (Upload, Submit, History, Extraktion der Output-Images).

- **Workflows (API-Format)**  
  In `apps/api/src/engine/workflows/`:
  - **2d_to_3d.json** – 2D→3D mit **TripoSR**: LoadImage → TripoSRModelLoader → TripoSRSampler. Erfordert Extension **ComfyUI-Flowty-TripoSR** und Modell **tsr.pt** im ComfyUI-Model-Ordner.
  - **2d_to_3d_simple.json** – Minimal (LoadImage → SaveImage) zum Testen der Anbindung ohne TripoSR.
  - **README.md** – Beschreibung der Workflows und wie man eigene (mit mindestens einem LoadImage-Node) einbindet.

- **Frontend**  
  Im ComfyUI-Modal (Engine → ComfyUI → Verbinden): Abschnitt **„Workflow ausführen (2D→3D)“** mit Eingabe für Bild-URL, Button „Workflow ausführen“, Anzeige von Fehlern und Links zu den Ergebnis-Bildern.

### Einstellungen / Persistenz

- Engine-URLs und Meshy-API-Key: `localStorage` unter dem Key `rigbox_settings` (bis ein Backend-Endpoint für Einstellungen existiert).
- API-Konfiguration: `apps/api/src/config/settings.py` – u. a. `comfyui_url` (Default `http://localhost:8188`); die vom User im Frontend gesetzte ComfyUI-URL wird pro Request im Body an `POST /api/engine/comfy/run-workflow` übergeben.

### Technik-Überblick

- **ComfyUI:** Zugriff nur per **HTTP-API** (kein CLI). Endpoints: `/upload/image`, `/prompt`, `/history/{prompt_id}`, `/view`.
- **Workflow-Auswahl:** Über `workflow_id` (z. B. `2d_to_3d` oder `2d_to_3d_simple`); zugehörige JSON-Datei in `apps/api/src/engine/workflows/{workflow_id}.json`.
- **Lokal auf Apple M4:** ComfyUI läuft mit Metal (MPS); ComfyUI Desktop nutzt standardmäßig Port **8000**.

---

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
