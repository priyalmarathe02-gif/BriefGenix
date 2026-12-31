# BriefGenix Frontend & Full-Stack Platform

Full-stack Phase 1–4 implementation for **BriefGenix**, pairing the Next.js 16 frontend with the FastAPI + SQLite + Google Gemini backend in `BriefGenix-main/BriefGenix-main` (`http://localhost:8000`).

## Tech Stack

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide React
- **Backend:** FastAPI + SQLAlchemy 2.x + SQLite + Google `google-genai` SDK + FPDF2

## Routes Implemented

### Authentication & Protected Access
- `/signup`, `/login`, `/forgot-password`, `/reset-password` — Full backend authentication with salted scrypt password hashing, server-tracked revocable HttpOnly + Bearer sessions (`POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`)
- Protected `/dashboard` and all project routes via `AuthGuard` and per-user backend ownership checks (`owner_id`)

### Phase 1 & Phase 2
- `/` — Landing Page
- `/dashboard` — Protected Projects Workspace connected to `GET /api/projects`
- `/dashboard/projects/new` — Project creation (`POST /api/projects`)
- `/dashboard/projects/[projectId]` — Project Workspace displaying request history, live analysis metrics, brief status, and project deletion

### Phase 3
- `/dashboard/projects/[projectId]/requirements` — Verbatim Client Request Input (`POST /api/projects/{project_id}/requests`) and live Gemini analysis (`POST /api/analyze`)
- `/dashboard/projects/[projectId]/analysis/[analysisId]` — AI Analysis & Unified Clarification/Review Workspace (`PATCH /api/requirements/{id}`, `PATCH /api/issues/{id}`, `PATCH /api/questions/{id}`, `POST /api/requirements/{id}/client-confirmation`)

### Phase 4
- `/dashboard/projects/[projectId]/brief` — Project Brief Generator & Saved Version Launcher (`GET /api/projects/{id}/briefs`, `POST /api/briefs/generate`)
- `/dashboard/projects/[projectId]/brief/[briefId]` — Structured 12-Section Brief Editor (`PATCH /api/briefs/{id}` with revision history & unsaved-changes protection) and real server-side PDF export (`GET /api/briefs/{id}/export`)

## Environment Configuration

Copy `.env.example` to `.env.local` for frontend config, and configure `BriefGenix-main/BriefGenix-main/backend/.env` using `BriefGenix-main/BriefGenix-main/backend/.env.example` for backend config (`GEMINI_API_KEY`, `AI_PROVIDER=gemini`, and optional `SMTP_*` settings).

## Scripts

```bash
npm run dev     # Start Next.js development server (port 3000)
npm run lint    # Run ESLint
npm test        # Run frontend unit tests
npm run build   # Build production bundle
```
