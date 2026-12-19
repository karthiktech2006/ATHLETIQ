# ATHLETIQ

**Every Talent Deserves a Chance.**  
AI-Powered Sports Talent Assessment & Discovery Platform — SIH25073 (Smart India Hackathon)

## Architecture

```text
ATHLETIQ/
├── frontend/     # React + Vite + TypeScript + Tailwind CSS
├── backend/      # Django + Django REST Framework + PostgreSQL + JWT
├── ai_engine/    # MediaPipe Pose Landmarker + OpenCV movement analysis
├── docs/         # Architecture & API documentation
└── scripts/      # Setup and utility scripts
```

## Quick Start (Development)

### 1. Backend
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
copy .env.example .env
cd backend
python manage.py migrate
python manage.py runserver
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

## Running Tests
- Backend: `.\.venv\Scripts\python.exe -m pytest` (from `backend/`)
- Frontend: `npm test` (from `frontend/`)
