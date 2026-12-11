# CodeAudit Studio

**AI-Powered Intelligent Source Code Quality Assessment, Bug Detection, and Automated Correction System**

CodeAudit Studio is a full-stack web application built for evaluating source code quality, detecting syntax/logical bugs and CWE-mapped security vulnerabilities, calculating deterministic rule-based quality scores, generating automated repairs with post-fix static re-verification using the **Google Gemini API** (`google-genai` SDK), and exporting downloadable PDF reports.

---

## Architecture & Tech Stack

| Layer | Technology |
|---|---|
| **Frontend (Web)** | React 18, Vite, Tailwind CSS, React Router |
| **Mobile App (iOS & Android)** | React Native, Expo SDK 58, React Navigation, Expo SecureStore, React Native SVG |
| **Code Editor & Diff** | Monaco Editor (`@monaco-editor/react` Editor + Side-by-Side `DiffEditor`) |
| **Charts** | Recharts (Quality Trend `AreaChart`, Severity `BarChart`, Dimension `RadarChart`) |
| **Backend API** | Python 3.12, FastAPI, Pydantic v2, Uvicorn |
| **Database** | MySQL (`SQLAlchemy 2.0` + `PyMySQL`) |
| **Authentication** | `JWTAuthMiddleware`, `PyJWT` Access/Refresh Tokens, Argon2 (`pwdlib`) |
| **AI Engine** | Google Gemini API (`google-genai` Interactions API, default `gemini-4-hydrogen`) |
| **PDF Reports** | ReportLab (`reportlab`) |

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py                  # JWT Bearer auth & DB session dependencies
│   │   │   └── v1/
│   │   │       ├── router.py            # Aggregated REST router
│   │   │       └── endpoints/
│   │   │           ├── auth.py          # POST /auth/register, /login, /refresh
│   │   │           ├── users.py         # GET & PATCH /users/profile
│   │   │           ├── code.py          # POST /code/analyze & POST /code/correct
│   │   │           ├── analysis.py      # GET /analysis/history, /overview, /{id}, apply-correction
│   │   │           ├── reports.py       # GET /reports/{id} & GET /reports/{id}/pdf
│   │   │           └── health.py        # GET /health
│   │   ├── core/
│   │   │   ├── config.py                # Pydantic Settings loaded from backend/.env
│   │   │   ├── exceptions.py            # Global API, Pydantic, & SQLAlchemy error handlers
│   │   │   ├── middleware.py            # JWTAuthMiddleware
│   │   │   └── security.py              # Argon2 hashing & JWT encode/decode
│   │   ├── db/
│   │   │   ├── base.py                  # SQLAlchemy declarative base
│   │   │   └── session.py               # MySQL engine, pool, & schema bootstrap
│   │   ├── models/                      # Normalized 6-table MySQL schema
│   │   │   ├── user.py                  # users
│   │   │   ├── submission.py            # code_submissions (preserves original code)
│   │   │   ├── analysis.py              # analysis_results
│   │   │   ├── bug.py                   # detected_bugs
│   │   │   ├── correction.py            # corrected_codes (stored separately)
│   │   │   └── history.py               # analysis_history
│   │   ├── schemas/
│   │   │   ├── auth.py                  # Auth & user profile schemas
│   │   │   └── analysis.py              # Submission, analysis, correction & report schemas
│   │   ├── services/
│   │   │   ├── analysis/
│   │   │   │   ├── language_detector.py # Extension & lexical language detection
│   │   │   │   ├── static_analyzer.py   # Python AST & multi-language static analysis
│   │   │   │   ├── security_analyzer.py # Static CWE security scanner
│   │   │   │   ├── ai_analyzer.py       # Gemini API contextual inspection & error mapping
│   │   │   │   ├── quality_scorer.py    # Deterministic rule-based scoring engine
│   │   │   │   ├── result_formatter.py  # Finding deduplication & JSON formatting
│   │   │   │   └── pipeline.py          # End-to-end analysis pipeline
│   │   │   ├── correction/
│   │   │   │   └── corrector.py         # AI correction + post-fix static re-verification
│   │   │   ├── report_pdf.py            # ReportLab PDF report generator
│   │   │   └── validation.py            # File upload & language validation
│   │   └── main.py                      # FastAPI entry point, middleware, & CORS
│   ├── scripts/
│   │   └── init_db.sql                  # Manual MySQL 6-table DDL script
│   ├── tests/
│   │   └── test_api_and_static.py       # Pytest unit & endpoint integration tests
│   ├── .env.example                     # Backend environment template
│   └── requirements.txt                 # Python dependencies
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── analysis/                # IssueCard, QualityBreakdown
    │   │   ├── charts/                  # QualityTrendChart, SeverityDistributionChart, QualityRadarChart
    │   │   ├── common/                  # AlertBanner, Badge, EmptyState, MetricCard, ScoreRing
    │   │   ├── editor/                  # CodeEditorPanel, CodeDiffPanel
    │   │   └── layout/                  # AppShell, ProtectedRoute
    │   ├── context/
    │   │   └── AuthContext.jsx          # Session hydration & auth state
    │   ├── pages/                       # Landing, Login, Register, Dashboard, Analyze, Results, AutomatedCorrection, History, Settings
    │   ├── services/                    # Axios client with refresh rotation + API services
    │   ├── utils/                       # Language metadata & formatting helpers
    │   ├── App.jsx
    │   ├── index.css
    │   └── main.jsx
    ├── .env.example                     # Frontend environment template
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    └── vite.config.js
```

---

## Deterministic Quality Scoring Rules

Scores are computed deterministically from static metrics and deduplicated findings (never randomly generated):

- **Dimension Base**: `100.0` each for `reliability`, `security`, `maintainability`, `performance`, and `readability`.
- **Syntax Error Penalty**: `-30.0` reliability and `-20.0` maintainability when `syntax_valid == False`.
- **Severity Penalties**: `critical (-20)`, `high (-12)`, `medium (-6)`, `low (-2.5)`, `info (-0.5)` applied to the matching dimension (`security` -> Security, `bug`/`type_safety` -> Reliability, `performance` -> Performance, `code_smell` -> Maintainability, `style` -> Readability).
- **Complexity & Hygiene Penalties**:
  - Cyclomatic complexity `> 10`: `-2.0` per point over `10` (capped at `-20.0` maintainability)
  - Nesting depth `> 3`: `-4.0` per level over `3` (capped at `-16.0` readability)
  - Duplicate code blocks: `-4.0` per block (capped at `-16.0` maintainability)
  - Unused symbols: `-2.0` per symbol (capped at `-12.0` maintainability)
  - Long lines (`>= 3` lines `> 100` chars): `-4.0` readability
  - Low documentation density (`< 5%` comments on `> 30` LOC): `-5.0` readability
- **Composite `quality_score`**: `0.25 * reliability + 0.25 * security + 0.20 * maintainability + 0.15 * performance + 0.15 * readability`.

---

## Installation & Database Setup

### Prerequisites
- **Python** 3.11+
- **Node.js** 18+ and **npm**
- **MySQL Server** 8.0+
- **Google Gemini API Key**

### 1. Database Setup (MySQL)

Start MySQL Server on `127.0.0.1:3306`. The FastAPI lifespan hook automatically creates `code_audit_db` and all 6 tables on startup, or you can run the schema script manually:

```bash
mysql -u root -p < backend/scripts/init_db.sql
```

### 2. Backend Installation & Environment Configuration

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:

```env
APP_NAME="CodeAudit Studio"
CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"

# Generate with: python -c "import secrets; print(secrets.token_hex(32))"
JWT_SECRET_KEY="<64-char-random-hex-secret>"
JWT_ALGORITHM="HS256"
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=7

MYSQL_HOST="127.0.0.1"
MYSQL_PORT=3306
MYSQL_USER="root"
MYSQL_PASSWORD="your_mysql_password"
MYSQL_DATABASE="code_audit_db"

# Server-side ONLY - never expose to frontend
GEMINI_API_KEY="your_google_gemini_api_key"
GEMINI_MODEL="gemini-4-hydrogen"
GEMINI_MAX_OUTPUT_TOKENS=8192
GEMINI_TIMEOUT_MS=60000
```

### 3. Frontend Installation & Configuration

```bash
cd frontend
npm install
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

---

## API Documentation

Interactive OpenAPI / Swagger UI is served at `http://127.0.0.1:8000/docs` (and ReDoc at `/redoc`).

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/health` | Live MySQL & Gemini configuration diagnostics | Public |
| `POST` | `/auth/register` | Register account & issue JWT tokens | Public |
| `POST` | `/auth/login` | Authenticate user & issue JWT tokens | Public |
| `POST` | `/auth/refresh` | Rotate access & refresh JWT tokens | Public |
| `GET` | `/users/profile` | Retrieve authenticated user profile | JWT |
| `PATCH` | `/users/profile` | Update authenticated user profile | JWT |
| `POST` | `/code/analyze` | Analyze inline code or uploaded file (JSON or multipart) | JWT |
| `POST` | `/code/correct` | Generate automated correction & run static re-verification | JWT |
| `GET` | `/analysis/history` | Paginated user-scoped analysis history | JWT |
| `GET` | `/analysis/overview` | Aggregated user metrics & chart data | JWT |
| `GET` | `/analysis/{id}` | Reopen full analysis details, bugs, & correction | JWT |
| `PATCH` | `/analysis/{id}/issues/{issue_id}` | Mark a detected bug resolved/unresolved | JWT |
| `POST` | `/analysis/{id}/apply-correction` | Mark verified fixes resolved (preserves original file) | JWT |
| `DELETE` | `/analysis/{id}` | Delete user's analysis & submission | JWT |
| `GET` | `/reports/{id}` | Structured JSON analysis report | JWT |
| `GET` | `/reports/{id}/pdf` | Downloadable PDF analysis report (`application/pdf`) | JWT |

---

## Testing Instructions

Run the backend test suite (covers language detection, static/security analyzers, deterministic scoring, Gemini error mappings, JWT middleware, file/language validation, cross-user access controls `403`, JSON reports, and PDF generation):

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Verify the frontend production build:

```bash
cd frontend
npm run build
```

Verify the mobile app bundles cleanly (Android, iOS, and Web):

```bash
cd mobile
npx expo export --platform android --platform ios --platform web
```

---

## Mobile App Setup (`mobile/` — Expo React Native)

1. Install mobile dependencies:
   ```bash
   cd mobile
   npm install
   ```
2. Install **Expo Go** on your Android or iOS phone (connected to the same Wi-Fi as your PC), or use an Android Emulator / iOS Simulator.
3. Ensure the FastAPI backend listens on `0.0.0.0:8000`:
   ```bash
   cd backend
   .\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
   ```
4. Start the Expo dev server:
   ```bash
   cd mobile
   npx expo start
   ```
   - Scan the QR code with **Expo Go** (Android) or Camera app (iOS).
   - The mobile app automatically detects your computer's LAN IP (`:8000`) when running via Expo Go, or you can override the Backend Server URL anytime under **Sign In -> Backend API** or **Profile & Settings**.

---

## Local Deployment Instructions

1. Ensure MySQL Server is running and `backend/.env` has valid `MYSQL_*`, `JWT_SECRET_KEY`, and `GEMINI_API_KEY` values.
2. Start the FastAPI backend:
   ```bash
   cd backend
   .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
   ```
3. In a second terminal, start the React frontend (or serve `frontend/dist` after `npm run build`):
   ```bash
   cd frontend
   npm run dev
   ```
4. Access the application at `http://127.0.0.1:5173/`.

---

## Deploying to Vercel + Cloud Backend

Because this project has a separated **React (Vite)** frontend and **Python FastAPI + MySQL** backend:

1. **Deploy Frontend (`frontend/`) on Vercel**:
   - In Vercel **Project Settings → General → Root Directory**, set it to **`frontend`** (do not deploy the repository root `/` as a Python function).
   - Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.
   - `frontend/vercel.json` is included so React Router paths (`/dashboard`, `/analyze`, `/login`, etc.) work on page refresh.
   - Add Vercel Environment Variable:
     - `VITE_API_BASE_URL=https://<your-deployed-fastapi-url>`
2. **Deploy Backend (`backend/`) + Cloud MySQL**:
   - Host `backend/` on **Render**, **Railway**, or a Python VPS (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
   - Provision a cloud MySQL database (e.g., Railway MySQL, Aiven, or TiDB Cloud) because cloud hosts cannot reach `127.0.0.1` on your local PC.
   - Set `JWT_SECRET_KEY`, `MYSQL_*`, `GEMINI_API_KEY`, and `CORS_ORIGINS=https://<your-app>.vercel.app` in your backend host's environment variables.
