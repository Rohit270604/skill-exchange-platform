# Production Deployment Guide — Skill Exchange Platform

This guide covers deploying the existing **Skill Exchange Platform** (`https://github.com/Rohit270604/skill-exchange-platform`) using:

- **Database:** Neon PostgreSQL
- **Backend:** Render Web Service (FastAPI + Uvicorn)
- **Frontend:** Cloudflare Pages (React + Vite)

---

## 1. Neon PostgreSQL Database Setup

1. Sign in to [Neon Console](https://console.neon.tech/) and create a new project (e.g., `skill-exchange-prod`).
2. Select PostgreSQL 16 (or 15+) and choose a region close to your Render Web Service region (e.g., `aws-us-east-1` or `aws-ap-southeast-1`) to minimize latency.
3. In the Neon Dashboard, open **Connection Details**.
4. Copy the PostgreSQL connection string. It will look like:
   ```text
   postgresql://<user>:<password>@<endpoint-host>/<database>?sslmode=require
   ```
   - Neon requires SSL (`sslmode=require`). Even if `sslmode` is omitted, the backend (`backend/app/config.py`) automatically enforces `sslmode=require` for non-localhost PostgreSQL URLs and normalizes `postgres://` to `postgresql://`.
   - You can use either the **direct** or **pooled** (`-pooler`) Neon connection string. Keep SQLAlchemy pool sizes modest (`DB_POOL_SIZE=5`, `DB_MAX_OVERFLOW=10`, `DB_POOL_RECYCLE=300`) so idle Neon compute suspensions are handled cleanly via `pool_pre_ping=True`.

---

## 2. Render Web Service Setup (Backend)

1. Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Web Service**.
2. Connect your GitHub repository: `Rohit270604/skill-exchange-platform`.
3. Configure the service settings:

| Setting | Value |
| :--- | :--- |
| **Language / Runtime** | `Python 3` |
| **Root Directory** | `backend` |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| **Health Check Path** | `/health` |

> **Note on Render `PORT`:** Render automatically injects the `PORT` environment variable at runtime. Binding `--host 0.0.0.0 --port $PORT` ensures FastAPI listens on the expected interface and port.

---

## 3. Required Render Environment Variables

Add the following environment variables in **Render → Service → Environment**:

| Variable | Required | Example / Value | Notes |
| :--- | :--- | :--- | :--- |
| `ENVIRONMENT` | Yes | `production` | Enforces strong `SECRET_KEY` and disables localhost CORS wildcard regex |
| `DATABASE_URL` | Yes | `postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require` | Neon PostgreSQL connection string |
| `SECRET_KEY` | Yes | *(generate 32+ char random string)* | Generate with: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `ALGORITHM` | No | `HS256` | JWT signing algorithm (default `HS256`) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` | JWT expiration in minutes |
| `FRONTEND_URL` | Yes | `https://skill-exchange-platform.pages.dev` | Your Cloudflare Pages production URL (no trailing slash) |
| `BACKEND_CORS_ORIGINS` | Recommended | `https://skill-exchange-platform.pages.dev` | Comma-separated origins (or JSON array) allowed by CORS |
| `CORS_ORIGIN_REGEX` | Optional | `^https://([a-z0-9-]+\.)?skill-exchange-platform\.pages\.dev$` | Optional regex if you want Cloudflare Pages preview URLs allowed |
| `JITSI_DOMAIN` | No | `meet.jit.si` | Jitsi domain for 1-on-1 video learning rooms |
| `AUTO_INIT_DB` | No | `true` | Runs idempotent `init_db()` on startup (`false` if you only run `create_tables.py` manually) |
| `DB_POOL_SIZE` | No | `5` | SQLAlchemy connection pool size |
| `DB_MAX_OVERFLOW` | No | `10` | Max overflow connections |
| `DB_POOL_TIMEOUT` | No | `30` | Connection checkout timeout (seconds) |
| `DB_POOL_RECYCLE` | No | `300` | Recycle connections every 5 minutes for Neon idle sleep compatibility |

> **Important:** After deploying Cloudflare Pages and getting your final `.pages.dev` (or custom domain) URL, ensure `FRONTEND_URL` / `BACKEND_CORS_ORIGINS` on Render matches that exact `https://...` origin (with no trailing `/`) and redeploy/restart Render if updated.

---

## 4. Cloudflare Pages Setup (Frontend)

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your repository: `Rohit270604/skill-exchange-platform`.
3. Configure the build settings:

| Setting | Value |
| :--- | :--- |
| **Root Directory (Path)** | `frontend` |
| **Framework preset** | `Vite` (or `None`) |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |

> **SPA Routing:** `frontend/wrangler.jsonc` configures `"not_found_handling": "single-page-application"` with `"directory": "./dist"` for Cloudflare Workers Static Assets (do not add `/* /index.html 200` in `_redirects`, which triggers Cloudflare error `100324`). This ensures React Router routes (e.g., `/dashboard`, `/sessions/1/room`, `/admin/dashboard`) work on direct loads and browser refreshes.

---

## 5. Required Cloudflare Pages Environment Variables

In **Cloudflare Pages → Settings → Environment variables** (set for **Production** and **Preview**):

| Variable | Required | Example Value |
| :--- | :--- | :--- |
| `VITE_API_URL` | Yes | `https://your-backend-service.onrender.com` |
| `NODE_VERSION` | Optional | `20` |

> **Notes:**
> - `frontend/src/api/axios.js` reads `VITE_API_URL` and automatically appends `/api` if not already present.
> - **Never** place `DATABASE_URL`, `SECRET_KEY`, or admin credentials in Cloudflare Pages environment variables (Vite bundles `VITE_*` variables into client-side JS).
> - Changing `VITE_API_URL` in Cloudflare Pages requires triggering a new deployment because Vite embeds environment variables at build time.

---

## 6. Database Initialization, Migration & Admin Creation

Because `create_admin.py` no longer contains hardcoded default credentials, initialize your Neon database and admin user securely without committing secrets.

### Option A: Run from your local machine against Neon (works on Render Free tier too)

From the `backend/` directory (using your Python virtual environment):

1. Set your Neon `DATABASE_URL` temporarily in your shell session (do **not** commit it):
   ```powershell
   # PowerShell
   $env:DATABASE_URL="postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require"
   ```
   ```bash
   # Bash / macOS / Linux
   export DATABASE_URL="postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require"
   ```

2. Create tables, compatibility views, and seed the default skill catalogue:
   ```bash
   python create_tables.py
   ```

3. Create your initial admin account securely (interactive password prompt — never echoed or stored in git):
   ```bash
   python create_admin.py --email admin@yourdomain.com --name "Platform Admin"
   ```
   Or using environment variables in non-interactive shells:
   ```bash
   ADMIN_EMAIL="admin@yourdomain.com" ADMIN_PASSWORD="YourStrongPassword123!" ADMIN_NAME="Platform Admin" python create_admin.py
   ```

### Option B: Run inside Render Shell (Render paid plans)

Open **Render → Service → Shell** (already inside `backend/` with Render env vars loaded):

```bash
python create_tables.py
python create_admin.py
```

---

## 7. Deployment Testing Instructions

After both Render and Cloudflare Pages finish deploying:

1. **Backend Health Check:**
   ```bash
   curl https://your-backend-service.onrender.com/health
   ```
   Expected response (`200 OK`):
   ```json
   {"status":"healthy"}
   ```

2. **API Docs Verification:**
   Open `https://your-backend-service.onrender.com/docs` in your browser and confirm Swagger UI loads.

3. **Frontend & CORS Verification:**
   - Open your Cloudflare Pages URL (`https://your-site.pages.dev`).
   - Open Browser DevTools → **Network** tab.
   - Register a new user or log in and verify `POST https://your-backend-service.onrender.com/api/auth/login` returns `200 OK` with no CORS errors.

4. **React Router SPA Refresh Check:**
   - Navigate to `/dashboard`, `/connections`, `/sessions`, or `/admin/dashboard` and press **F5 / Refresh**.
   - Confirm the page reloads cleanly without a Cloudflare `404`.

5. **Database Persistence & Skill Catalogue Check:**
   - Verify default skills appear in profile skill selection (`Python`, `Java`, `React`, `PostgreSQL`, `Machine Learning`).
   - Log in with the admin account created via `create_admin.py` and verify `/admin/dashboard` loads statistics and user/skill management.

6. **Jitsi Video Learning over HTTPS:**
   - Create/accept a connection and schedule + accept a learning session.
   - Click **Join Session** to open `/sessions/:sessionId/room`.
   - Confirm `https://meet.jit.si/external_api.js` loads over HTTPS with no mixed-content errors and browser prompts for camera/microphone permissions.
   - *Note:* Public `meet.jit.si` rooms may prompt the first participant to authenticate as moderator depending on Jitsi public server policy; for unauthenticated/custom branding, set `JITSI_DOMAIN` on Render to your own Jitsi instance or JaaS domain.
