import logging
from sqlalchemy import text
from app.database.session import engine, Base, SessionLocal
from app.models.skill import seed_default_skills
import app.models

logger = logging.getLogger(__name__)


def init_db() -> None:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        Base.metadata.create_all(bind=engine)

        if engine.dialect.name == "postgresql":
            with engine.begin() as connection:
                connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS bio VARCHAR(500);"))
                connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;"))
                connection.execute(text("ALTER TABLE skills ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;"))

        try:
            with engine.begin() as conn:
                if conn.dialect.name == "postgresql":
                    conn.execute(text("CREATE OR REPLACE VIEW contact_requests AS SELECT * FROM connection_requests;"))
                    conn.execute(text("CREATE OR REPLACE VIEW connections AS SELECT * FROM connection_requests;"))
                else:
                    conn.execute(text("CREATE VIEW IF NOT EXISTS contact_requests AS SELECT * FROM connection_requests;"))
                    conn.execute(text("CREATE VIEW IF NOT EXISTS connections AS SELECT * FROM connection_requests;"))
        except Exception as view_exc:
            logger.warning("Could not create compatibility views: %s", view_exc)

        db = SessionLocal()
        try:
            seed_default_skills(db)
        finally:
            db.close()
    except Exception as e:
        logger.error("Error during database initialization: %s", e)
        raise e


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    init_db()
