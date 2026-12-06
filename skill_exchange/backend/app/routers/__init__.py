from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.routers.profile import router as profile_router
from app.routers.skills import router as skills_router
from app.routers.exchanges import router as exchanges_router
from app.routers.admin import router as admin_router
from app.routers.recommendations import router as recommendations_router
from app.routers.connections import router as connections_router
from app.routers.learning_sessions import router as learning_sessions_router

__all__ = [
    "auth_router",
    "users_router",
    "profile_router",
    "skills_router",
    "exchanges_router",
    "admin_router",
    "recommendations_router",
    "connections_router",
    "learning_sessions_router",
]




