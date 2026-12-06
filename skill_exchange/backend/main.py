"""
Root ASGI entry point for Skill Exchange Backend.
Proxies to app.main:app for convenience when running `uvicorn main:app`.
"""
from app.main import app

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
