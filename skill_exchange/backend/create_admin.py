import sys
from app.database.session import SessionLocal
from app.models.user import User
from app.auth.security import hash_password


def create_or_promote_admin(email="admin@example.com", password="AdminPass123!", name="System Admin"):
    email = email.lower().strip()
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user:
            user.role = "admin"
            user.is_active = True
            user.is_blocked = False
            db.commit()
            print(f"[SUCCESS] Existing user '{email}' has been promoted to role='admin'!")
            print(f"You can now log in with '{email}' to access the Admin Dashboard.")
        else:
            new_admin = User(
                name=name,
                email=email,
                password_hash=hash_password(password),
                role="admin",
                is_active=True,
                is_blocked=False,
            )
            db.add(new_admin)
            db.commit()
            print(f"[SUCCESS] New admin created successfully!")
            print(f"Email    : {email}")
            print(f"Password : {password}")
            print(f"Role     : admin")
    except Exception as e:
        db.rollback()
        print(f"[ERROR] Failed to create or promote admin: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) > 1:
        target_email = sys.argv[1]
        target_pwd = sys.argv[2] if len(sys.argv) > 2 else "AdminPass123!"
        target_name = sys.argv[3] if len(sys.argv) > 3 else "Admin User"
        create_or_promote_admin(target_email, target_pwd, target_name)
    else:
        create_or_promote_admin()

