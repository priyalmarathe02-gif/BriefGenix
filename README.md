
# BriefGenix

### From Unstructured Client Requests to Structured, Evidence-Backed Project Briefs

**BriefGenix** is an AI-powered requirements engineering platform that transforms informal client requests into structured, traceable, and actionable project briefs.

It helps developers and project teams analyze client requirements, identify missing or ambiguous information, manage clarification workflows, validate requirements, and generate professional project documentation using AI.

> **AI assists the requirements engineering process; it does not invent client decisions.**

---

## Overview

Client requirements are often communicated through informal messages, incomplete descriptions, and unstructured conversations. Translating these inputs into reliable technical documentation can be time-consuming and may lead to misunderstandings.

BriefGenix addresses this challenge through an integrated AI-assisted workflow that preserves the original client request, extracts structured requirements, identifies information gaps, and supports requirement validation before generating the final project brief.

### Key Objectives

- Transform unstructured client requests into structured requirements.
- Identify confirmed, unclear, and missing information.
- Preserve original client input and supporting evidence.
- Generate relevant clarification questions.
- Support developer review and explicit client confirmation.
- Generate editable, structured project briefs.
- Maintain revision history and export documentation as PDF.

---

## Key Features

### 1. Authentication & Access Control
- User registration and login.
- Secure password hashing using scrypt.
- Revocable server-tracked authentication sessions.
- Forgot-password and password-reset workflows.
- Protected dashboard and project routes.
- Backend-enforced project ownership and access isolation.

### 2. Project Management
- Create and manage projects.
- View project-specific request history.
- Track analysis and brief-generation status.
- Access dedicated project workspaces.
- Delete projects through backend integration.

### 3. AI-Powered Requirements Analysis
- Submit original client requests without altering their content.
- Analyze requests using Google Gemini.
- Extract structured project requirements.
- Classify information as confirmed, unclear, or missing.
- Identify potential issues and requirement gaps.
- Generate contextual clarification questions.
- Maintain evidence traceability through original request quotations.

### 4. Requirement Review & Validation
- Review AI-extracted requirements.
- Update requirement statuses.
- Mark requirements as developer-approved.
- Manage identified issues and clarification questions.
- Record explicit client confirmations separately.

### 5. Structured Project Brief Generation

Generate comprehensive project briefs containing 12 structured sections:

1. Project Overview
2. Objectives
3. Project Scope
4. Functional Requirements
5. Non-Functional Requirements
6. User Roles
7. Workflows
8. Technical Requirements
9. Constraints and Dependencies
10. Open Questions
11. Risks and Issues
12. Acceptance Criteria

### 6. Brief Editing & Export
- Edit generated brief content.
- Save modifications through backend APIs.
- Maintain revision history.
- Protect against accidental loss of unsaved changes.
- Preserve original client request information.
- Export structured project briefs as PDF.

---

## Application Workflow

```text
Project Creation
      |
      v
Client Request Submission
      |
      v
AI-Powered Analysis (Gemini)
      |
      v
Requirement Classification
      |
      v
Developer Review
      |
      v
Client Confirmation
      |
      v
Structured Brief Generation
      |
      v
Brief Editing & Revision History
      |
      v
PDF Export
```

### Requirement Integrity

BriefGenix maintains a clear distinction between:

- **AI-Suggested:** Information extracted or proposed by AI.
- **Developer-Approved:** Information reviewed and approved by the developer.
- **Client-Confirmed:** Information explicitly confirmed by the client.

Developer approval is never treated as client confirmation. Missing information remains clearly identified rather than being fabricated.

---

## Technical Architecture

BriefGenix follows a decoupled frontend-backend architecture.

```text
                 USER
                   |
                   v
            NEXT.JS FRONTEND
                   |
             REST API / JSON
                   |
                   v
             FASTAPI BACKEND
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
   AUTH &       GEMINI      BRIEF &
   PROJECTS      AI        PDF ENGINE
       |           |           |
       +-----------+-----------+
                   |
                   v
           SQLALCHEMY + SQLITE
```

- **Frontend:** Handles the user interface, navigation, authentication experience, project workspaces, analysis, and brief editing.
- **Backend:** Manages authentication, authorization, project data, AI processing, requirement reviews, revisions, and PDF generation.
- **AI Layer:** Google Gemini analyzes client requests and produces structured requirement data.
- **Database:** SQLite with SQLAlchemy stores application and workflow data.
- **API Communication:** The frontend communicates with the backend through REST APIs. Database access remains on the backend.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS v4 |
| UI & Animation | Framer Motion, Lucide React |
| Backend | Python, FastAPI |
| ORM | SQLAlchemy 2.x |
| Validation | Pydantic |
| Database | SQLite |
| AI Integration | Google Gemini API, `google-genai` |
| PDF Generation | FPDF2 |
| Testing | Pytest, HTTPX |
| Development | Git, GitHub, npm |

---

## Application Routes

| Route | Functionality |
|---|---|
| `/` | Landing Page |
| `/signup` | User Registration |
| `/login` | User Authentication |
| `/forgot-password` | Password Recovery |
| `/reset-password` | Password Reset |
| `/dashboard` | Projects Dashboard |
| `/dashboard/projects/new` | Project Creation |
| `/dashboard/projects/[projectId]` | Project Workspace |
| `/dashboard/projects/[projectId]/requirements` | Client Request Submission |
| `/dashboard/projects/[projectId]/analysis/[analysisId]` | AI Analysis & Requirement Review |
| `/dashboard/projects/[projectId]/brief` | Brief Generation & Saved Versions |
| `/dashboard/projects/[projectId]/brief/[briefId]` | Brief Editor & PDF Export |

---

## Backend API Overview

### Authentication
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

### Projects & Requests
- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/{project_id}/requests`
- `POST /api/projects/{project_id}/requests`

### AI Analysis
- `POST /api/analyze`
- `GET /api/analysis/{analysis_id}`
- `GET /api/projects/{project_id}/analyses`

### Requirement Review
- `PATCH /api/requirements/{requirement_id}`
- `POST /api/requirements/{requirement_id}/client-confirmation`
- `PATCH /api/issues/{issue_id}`
- `PATCH /api/questions/{question_id}`

### Project Briefs
- `POST /api/briefs/generate`
- `GET /api/briefs/{brief_id}`
- `PATCH /api/briefs/{brief_id}`
- `GET /api/projects/{project_id}/briefs`
- `GET /api/briefs/{brief_id}/revisions`
- `GET /api/briefs/{brief_id}/export`

For detailed request and response specifications, see:

`BriefGenix-main/BriefGenix-main/docs/API_CONTRACT.md`

---

## Project Structure

```text
BriefGenix/
|
├── public/
|
├── src/
|   ├── app/
|   |   ├── dashboard/
|   |   ├── login/
|   |   ├── signup/
|   |   ├── forgot-password/
|   |   └── reset-password/
|   |
|   ├── components/
|   |   ├── auth/
|   |   ├── dashboard/
|   |   ├── analysis/
|   |   └── brief/
|   |
|   ├── lib/
|   |   └── api/
|   |
|   └── types/
|
├── tests/
|
├── BriefGenix-main/
|   └── BriefGenix-main/
|       ├── backend/
|       |   ├── app/
|       |   ├── tests/
|       |   ├── .env.example
|       |   └── requirements.txt
|       |
|       └── docs/
|           ├── API_CONTRACT.md
|           └── DATABASE_SCHEMA.md
|
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js and npm
- Python 3.10+
- Git
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/priyalmarathe02-gif/BriefGenix.git

cd BriefGenix
```

### 2. Configure the Frontend

Create `.env.local` from the provided example:

```bash
copy .env.example .env.local
```

Configure the backend API URL using the variable defined in `.env.example`.

### 3. Configure the Backend

Navigate to the backend directory:

```bash
cd BriefGenix-main/BriefGenix-main/backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```bash
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create the backend environment file:

```bash
copy .env.example .env
```

Configure your Gemini credentials:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key
```

Optional SMTP settings can be configured for real password-reset email delivery.

**Never commit real API keys, passwords, or environment files.**

### 4. Start the Backend

From the backend directory:

```bash
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend:

`http://localhost:8000`

API Documentation:

`http://localhost:8000/docs`

### 5. Start the Frontend

Open another terminal at the repository root:

```bash
npm install
npm run dev
```

Frontend:

`http://localhost:3000`

---

## Available Scripts

### Frontend

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run lint` | Run ESLint |
| `npm test` | Run frontend tests |
| `npm run build` | Build production application |

### Backend

Run from the backend directory:

```bash
python -m pytest -v
```

---

## Testing & Verification

The implementation has undergone backend, frontend, and full-stack integration testing.

| Verification | Result |
|---|---|
| Backend Tests | 80 Passed |
| Frontend Unit Tests | 5 Passed |
| TypeScript Check | Passed |
| ESLint | Passed |
| Production Build | Passed |
| Frontend-Backend Integration | Passed |
| Live Gemini Analysis | Verified |
| Authentication & Authorization | Verified |
| Brief Generation & PDF Export | Verified |
| Git Secret Scan | Clean |

The integration flow covers authentication, project creation, client request submission, Gemini analysis, requirement review, client confirmation, brief generation, editing, revision history, PDF export, and logout.

---

## Security & Data Integrity

- Salted scrypt password hashing.
- Revocable server-tracked authentication sessions.
- SHA-256 hashed session tokens.
- HttpOnly cookie and Bearer authentication support.
- Backend-enforced project ownership.
- Server-side API credential management.
- Original client request preservation.
- Evidence quotation integrity.
- Separate developer approval and client confirmation states.
- Explicit handling of missing and unconfirmed information.
- Environment files and local database artifacts excluded from Git.

---

## Contributors

**Priyal Marathe** · **Shreyal Marathe**

Collaboratively developed by both contributors, with contributions maintained through the GitHub repository.

---

## Project Status

**Phase 1–4 Implemented**

The core platform includes authentication, project management, Gemini-powered requirements analysis, requirement review, structured project brief generation, editing, revision history, and PDF export.

Production deployment and environment-specific configuration are separate from the completed core implementation.

---

## Vercel Deployment (Full-Stack Next.js + FastAPI + Postgres)

BriefGenix includes [`vercel.json`](vercel.json), [`api/index.py`](api/index.py), and [`requirements.txt`](requirements.txt) so the Next.js frontend and `/api/*` FastAPI backend deploy together on Vercel.

Configure these environment variables in your Vercel Project Settings (Production / Preview):

- `DATABASE_URL` (or `POSTGRES_URL` from Vercel Neon/Supabase Postgres integration) — required for persistent storage across serverless invocations
- `AI_PROVIDER=gemini` and `GEMINI_API_KEY` — required for live AI requirement analysis
- Optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` — for password-reset emails

---

## Repository

**GitHub:** [BriefGenix](https://github.com/priyalmarathe02-gif/BriefGenix)

**Built with:** Next.js · React · TypeScript · FastAPI · Python · SQLite · Google Gemini

---

*BriefGenix — Making project requirements clearer, traceable, and actionable.*
