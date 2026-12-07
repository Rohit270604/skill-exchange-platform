# Render Backend Deployment Guide — Skill Exchange Platform

This guide provides the exact settings and steps to deploy the FastAPI backend of **Skill Exchange Platform** (`https://github.com/Rohit270604/skill-exchange-platform`) to **Render Web Service**, connected to your **Neon PostgreSQL** database and **Cloudflare Workers** frontend.

---

## 1. Prerequisites Verified

- **Backend Entry Point:** `backend/app/main.py` (`app = FastAPI(...)`), ASGI target: `app.main:app`
- **Database:** Neon PostgreSQL (`DATABASE_URL` with `?sslmode=require`)
- **Frontend:** Deployed on Cloudflare Workers (`frontend/wrangler.jsonc`)
- **Python Version:** `3.12.8` (pinned in `backend/.python-version` for fast binary wheel installs of `numpy`, `scikit-learn`, and `psycopg2-binary`)

---

## 2. Exact Render Web Service Settings

Go to **Render Dashboard → New + → Web Service**, connect `Rohit270604/skill-exchange-platform`, and configure:

| Setting | Exact Value |
| :--- | :--- |
| **Service Name** | `skill-exchange-api` *(or your preferred unique name)* |
| **Runtime** | `Python 3` |
| **Branch** | `main` |
| **Region** | `Singapore` *(recommended to match Neon `ap-southeast-1` and reduce DB latency)* |
| **Root Directory** | `backend` |
| **Python Version** | `3.12.8` *(auto-detected from `backend/.python-version`, or set `PYTHON_VERSION=3.12.8`)* |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| **Instance Type** | `Free` *(512 MB RAM)* |
| **Health Check Path** | `/health` |

---

## 3. Exact Render Environment Variables

Add these under **Render → Service → Environment**:

| Variable Name | Required | Exact Value Format / Example |
| :--- | :--- | :--- |
| `PYTHON_VERSION` | Recommended | `3.12.8` |
| `ENVIRONMENT` | Yes | `production` |
| `DATABASE_URL` | Yes | `postgresql://<user>:<password>@<neon-host>/<dbname>?sslmode=require` |
| `SECRET_KEY` | Yes | `<random-48-char-string>` *(generate via `python -c "import secrets; print(secrets.token_urlsafe(48))"`) * |
| `ALGORITHM` | No | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` |
| `FRONTEND_URL` | Yes | `https://<your-worker-name>.<your-subdomain>.workers.dev` *(exact origin, no trailing slash)* |
| `BACKEND_CORS_ORIGINS` | Yes | `https://<your-worker-name>.<your-subdomain>.workers.dev` *(comma-separated if multiple origins)* |
| `CORS_ORIGIN_REGEX` | Optional | `^https://([a-z0-9-]+-)?<your-worker-name>\.<your-subdomain>\.workers\.dev$` *(optional for preview URLs)* |
| `JITSI_DOMAIN` | No | `meet.jit.si` |
| `AUTO_INIT_DB` | No | `true` |
| `DB_POOL_SIZE` | No | `5` |
| `DB_MAX_OVERFLOW` | No | `10` |
| `DB_POOL_TIMEOUT` | No | `30` |
| `DB_POOL_RECYCLE` | No | `300` |

> **Security:** Never commit `.env`, `DATABASE_URL`, or `SECRET_KEY` to GitHub. Only enter real secrets in the Render Environment dashboard.

---

## 4. Connect Cloudflare Workers Frontend to Render Backend

In **Cloudflare Dashboard → Workers & Pages → `skill-exchange-platform` → Settings → Variables and Secrets** (Build / Environment variable):

| Variable Name | Exact Value Format |
| :--- | :--- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com` |

### Does `VITE_API_URL` require an `/api` suffix?
- **No.** `frontend/src/api/axios.js` reads `VITE_API_URL` and automatically appends `/api` when the URL does not already end with `/api` or `/api/v1`.
- Both `https://skill-exchange-api.onrender.com` and `https://skill-exchange-api.onrender.com/api` work cleanly.
- After adding or updating `VITE_API_URL` in Cloudflare, trigger a fresh Cloudflare build/deployment so Vite embeds the production URL into the frontend bundle.

---

## 5. Step-by-Step Deployment Instructions

1. **Commit and push backend deployment updates to GitHub** (`main` branch).
2. **Create the Web Service on Render** using the exact settings in Section 2 (especially `Root Directory: backend` and `Region: Singapore` to stay co-located with Neon `ap-southeast-1`).
3. **Add all Environment Variables** from Section 3 in the Render dashboard and click **Deploy Web Service**.
4. **Wait for the build & startup** to finish and confirm `/health` passes (`200 OK`, `{"status":"healthy"}`).
5. **Create an admin user in Neon (if not already created):**
   Run locally from `backend/` with `backend/.env` pointing to Neon:
   ```powershell
   venv\Scripts\python.exe create_admin.py --email your-admin@example.com --name "Platform Admin"
   ```
6. **Set `VITE_API_URL`** in Cloudflare Workers to your new Render HTTPS URL (`https://<your-service>.onrender.com`) and redeploy the frontend.
7. **Test the live integration:**
   - Check `https://<your-service>.onrender.com/health` and `/docs`.
   - Open your Cloudflare Workers frontend URL and test registration, login, skills, ML recommendations, connections, Jitsi video session, and admin login/dashboard.
   - Note: Render's Free tier sleeps after 15 minutes of inactivity; the first request after sleep takes ~30–60 seconds to wake up.
