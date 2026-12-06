# Skill Exchange Platform

A simple web platform where users can connect and exchange skills (for example: learn React in exchange for teaching Python).

---

## 🛠️ Tech Stack

- **Frontend**: React (Vite), Tailwind CSS, React Router, Axios
- **Backend**: Python, FastAPI, SQLAlchemy, Pydantic
- **Database**: PostgreSQL
- **Auth**: JWT (JSON Web Tokens) + bcrypt

---

## 📁 Project Structure (Modules by Feature)

```text
skill_exchange/
├── backend/
│   ├── app/
│   │   ├── models/        # 📦 Database Models (User, Skill, UserSkill, SkillExchange)
│   │   ├── schemas/       # 📋 Validation Schemas (Auth, User, Skill, Exchange)
│   │   ├── services/      # ⚙️ Business Logic (AuthService, UserService, SkillService, ExchangeService)
│   │   ├── routers/       # 🌐 API Routers (Auth, Users, Skills, Exchanges)
│   │   ├── auth/          # 🔐 JWT Security & Auth Dependencies
│   │   ├── database/      # 🗄️ PostgreSQL connection & session
│   │   ├── config.py      # App configuration
│   │   └── main.py        # FastAPI entry point with Swagger docs
│   ├── MODULES_GUIDE.md   # 📖 Comprehensive module guide
│   ├── create_tables.py   # DB table initialization script
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── api/           # Axios setup
│   │   ├── components/    # Reusable UI components
│   │   ├── context/       # Auth context
│   │   ├── pages/         # Login, Register, Dashboard
│   │   ├── routes/        # Protected routes
│   │   ├── services/      # Modular Services (authService, userService, skillService, exchangeService)
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── run.bat                # One-click start script (Windows)
└── README.md
```

---

## 🚀 How to Run

### Quick Start (Windows)
Double-click `run.bat` or run in terminal:
```cmd
.\run.bat
```

---

### Manual Setup

#### 1. Backend

1. Navigate to backend:
   ```bash
   cd backend
   ```

2. Activate virtual environment:
   ```bash
   # Windows
   .venv\Scripts\activate
   ```

3. Setup environment variables:
   Create a `.env` file from `.env.example` and update your PostgreSQL credentials if needed.

4. Start backend server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   API Docs: `http://localhost:8000/docs`

#### 2. Frontend

1. Navigate to frontend:
   ```bash
   cd frontend
   ```

2. Install dependencies (first time only):
   ```bash
   npm install
   ```

3. Start dev server:
   ```bash
   npm run dev
   ```
   App URL: `http://localhost:5173`
