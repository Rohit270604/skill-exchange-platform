import argparse
import getpass
import os
import sys
from app.database.session import SessionLocal
from app.models.user import User
from app.auth.security import hash_password


def _resolve_credentials(
    email: str | None = None,
    password: str | None = None,
    name: str | None = None,
) -> tuple[str, str | None, str]:
    resolved_email = (email or os.getenv("ADMIN_EMAIL") or "").strip().lower()
    resolved_password = password if password is not None else os.getenv("ADMIN_PASSWORD")
    resolved_name = (name or os.getenv("ADMIN_NAME") or "System Admin").strip() or "System Admin"

    if not resolved_email:
        if sys.stdin.isatty():
            resolved_email = input("Admin email: ").strip().lower()
        else:
            raise ValueError(
                "Admin email is required. Set ADMIN_EMAIL or pass --email."
            )

    if not resolved_email or "@" not in resolved_email:
        raise ValueError("A valid admin email address is required.")

    return resolved_email, resolved_password, resolved_name


def create_or_promote_admin(
    email: str | None = None,
    password: str | None = None,
    name: str | None = None,
) -> None:
    resolved_email, resolved_password, resolved_name = _resolve_credentials(
        email=email,
        password=password,
        name=name,
    )

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == resolved_email).first()
        if user:
            user.role = "admin"
            user.is_active = True
            user.is_blocked = False
            db.commit()
            print(f"[SUCCESS] Existing user '{resolved_email}' has been promoted to role='admin'.")
        else:
            if not resolved_password:
                if sys.stdin.isatty():
                    resolved_password = getpass.getpass("Admin password (min 8 chars): ")
                    confirm_password = getpass.getpass("Confirm admin password: ")
                    if resolved_password != confirm_password:
                        raise ValueError("Passwords do not match.")
                else:
                    raise ValueError(
                        "Admin password is required to create a new admin. "
                        "Set ADMIN_PASSWORD or pass --password."
                    )

            if len(resolved_password) < 8:
                raise ValueError("Admin password must be at least 8 characters long.")

            new_admin = User(
                name=resolved_name,
                email=resolved_email,
                password_hash=hash_password(resolved_password),
                role="admin",
                is_active=True,
                is_blocked=False,
            )
            db.add(new_admin)
            db.commit()
            print("[SUCCESS] New admin created successfully.")
            print(f"Email : {resolved_email}")
            print("Role  : admin")
    except Exception as e:
        db.rollback()
        print(f"[ERROR] Failed to create or promote admin: {e}")
        sys.exit(1)
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Create or promote an admin user without hardcoded credentials."
    )
    parser.add_argument("positional_email", nargs="?", help="Optional admin email")
    parser.add_argument("positional_name", nargs="?", help="Optional admin display name")
    parser.add_argument("--email", dest="opt_email", help="Admin email (or set ADMIN_EMAIL)")
    parser.add_argument("--password", dest="opt_password", help="Admin password (or set ADMIN_PASSWORD)")
    parser.add_argument("--name", dest="opt_name", help="Admin name (or set ADMIN_NAME)")

    args = parser.parse_args()
    target_email = args.opt_email or args.positional_email
    target_name = args.opt_name or args.positional_name

    create_or_promote_admin(
        email=target_email,
        password=args.opt_password,
        name=target_name,
    )

