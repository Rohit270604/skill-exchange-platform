@echo off
title Skill Exchange Runner
echo ============================================================
echo           Starting Skill Exchange Project
echo ============================================================
echo.

echo [1/2] Starting FastAPI Backend on http://localhost:8000 ...
start "Skill Exchange - Backend" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\activate && uvicorn app.main:app --reload --port 8000"

echo [2/2] Starting React Vite Frontend on http://localhost:5173 ...
start "Skill Exchange - Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ============================================================
echo Servers started successfully!
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:8000
echo   API Docs : http://localhost:8000/docs
echo ============================================================
echo.
echo Opening browser in 3 seconds...
timeout /t 3 >nul
start http://localhost:5173
