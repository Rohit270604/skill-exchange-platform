import sys
import logging
from urllib.parse import urlparse

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("db_init")

try:
    from app.database import init_db
    from app.config import settings

    parsed = urlparse(settings.normalized_database_url)
    db_target = f"{parsed.hostname or 'unknown'}{parsed.path or ''}"
    logger.info("Connecting to database: %s", db_target)
    init_db()
    logger.info("Database tables and default skills initialized successfully!")
except Exception as exc:
    logger.error("Failed to initialize database: %s", exc)
    sys.exit(1)
