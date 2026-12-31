# BriefGenix Backend

FastAPI + SQLAlchemy 2.x + SQLite backend for BriefGenix.

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

## Run Development Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Health check: `GET http://localhost:8000/api/health`
- Swagger UI: `http://localhost:8000/docs`

## Run Tests

```bash
pytest
```
