import sys
import logging

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("db_init")

try:
    from app.database import init_db
    from app.config import settings

    logger.info(f"Connecting to database: {settings.DATABASE_URL.split('@')[-1]}")
    init_db()
    logger.info("Database tables initialized successfully!")
except Exception as exc:
    logger.error(f"Failed to initialize database: {exc}")
    sys.exit(1)
