from datetime import timedelta
import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.auth.security import verify_password, create_access_token, decode_access_token, hash_password
from app.auth.deps import require_admin
from app.main import app


class TestUserRegistration:

    def test_successful_registration(self, client: TestClient, db_session: Session):
        payload = {
            "name": "Alice Johnson",
            "email": "alice@example.com",
            "phone": "+1234567890",
            "password": "SecurePassword123!",
        }

        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 201

        data = response.json()
        assert "id" in data
        assert data["name"] == "Alice Johnson"
        assert data["email"] == "alice@example.com"
        assert data["phone"] == "+1234567890"
        assert data["role"] == "user"
        assert data["is_active"] is True
        assert "created_at" in data
        assert "updated_at" in data

        assert "password" not in data
        assert "password_hash" not in data

        db_user = db_session.query(User).filter(User.email == "alice@example.com").first()
        assert db_user is not None
        assert db_user.role == "user"
        assert db_user.password_hash != payload["password"]
        assert db_user.password_hash.startswith("$2b$") or db_user.password_hash.startswith("$2a$")
        assert verify_password(payload["password"], db_user.password_hash)

    def test_successful_registration_without_phone(self, client: TestClient, db_session: Session):
        payload = {
            "name": "Bob Smith",
            "email": "bob@example.com",
            "password": "AnotherPassword456!",
        }

        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["phone"] is None

        db_user = db_session.query(User).filter(User.email == "bob@example.com").first()
        assert db_user is not None
        assert db_user.phone is None

    def test_duplicate_email(self, client: TestClient):
        payload = {
            "name": "Charlie Brown",
            "email": "charlie@example.com",
            "phone": "+1987654321",
            "password": "Password123!",
        }

        res1 = client.post("/api/auth/register", json=payload)
        assert res1.status_code == 201

        res2 = client.post("/api/auth/register", json=payload)
        assert res2.status_code == 409
        assert "already exists" in res2.json()["detail"].lower()

        duplicate_payload_upper = {
            **payload,
            "name": "Different Name",
            "email": "CHARLIE@EXAMPLE.COM",
        }
        res3 = client.post("/api/auth/register", json=duplicate_payload_upper)
        assert res3.status_code == 409
        assert "already exists" in res3.json()["detail"].lower()

    @pytest.mark.parametrize(
        "invalid_email",
        [
            "not-an-email",
            "missing-at-domain.com",
            "@missing-username.com",
            "user@.com",
            "user@domain",
            "",
        ],
    )
    def test_invalid_email(self, client: TestClient, invalid_email: str):
        payload = {
            "name": "Invalid Email User",
            "email": invalid_email,
            "password": "SecurePassword123!",
        }
        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 422

    @pytest.mark.parametrize(
        "invalid_password,reason",
        [
            ("short1A", "Too short (< 8 characters)"),
            ("alllowercase123!", "Missing uppercase letter"),
            ("ALLUPPERCASE123!", "Missing lowercase letter"),
            ("NoDigitsInPassword!", "Missing digit"),
            ("", "Empty password"),
            ("   ", "Whitespace only"),
        ],
    )
    def test_invalid_password(self, client: TestClient, invalid_password: str, reason: str):
        payload = {
            "name": "Test User",
            "email": "password_test@example.com",
            "password": invalid_password,
        }
        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 422

    @pytest.mark.parametrize(
        "missing_field_payload,omitted_field",
        [
            ({"email": "test@example.com", "password": "Password123!"}, "name"),
            ({"name": "Test User", "password": "Password123!"}, "email"),
            ({"name": "Test User", "email": "test@example.com"}, "password"),
            ({}, "all fields"),
        ],
    )
    def test_missing_fields(self, client: TestClient, missing_field_payload: dict, omitted_field: str):
        response = client.post("/api/auth/register", json=missing_field_payload)
        assert response.status_code == 422

    def test_role_tampering_prevented(self, client: TestClient, db_session: Session):
        payload = {
            "name": "Eve Attacker",
            "email": "eve@example.com",
            "password": "Password123!",
            "role": "admin",
        }
        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 201

        data = response.json()
        assert data["role"] == "user"

        db_user = db_session.query(User).filter(User.email == "eve@example.com").first()
        assert db_user.role == "user"


class TestUserLoginAndJWT:

    @pytest.fixture
    def registered_user(self, db_session: Session) -> User:
        user = User(
            name="John Doe",
            email="john@example.com",
            phone="+1234567890",
            password_hash=hash_password("ValidPassword123!"),
            role="user",
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
        return user

    def test_valid_login(self, client: TestClient, registered_user: User):
        payload = {
            "email": "john@example.com",
            "password": "ValidPassword123!",
        }

        response = client.post("/api/auth/login", json=payload)
        assert response.status_code == 200

        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert "user" in data

        user_info = data["user"]
        assert user_info["id"] == registered_user.id
        assert user_info["email"] == registered_user.email
        assert user_info["name"] == registered_user.name
        assert user_info["role"] == "user"
        assert user_info["is_active"] is True

        assert "password" not in user_info
        assert "password_hash" not in user_info

        decoded = decode_access_token(data["access_token"])
        assert decoded["user_id"] == registered_user.id
        assert decoded["role"] == "user"
        assert decoded["sub"] == str(registered_user.id)
        assert "exp" in decoded

    def test_wrong_password(self, client: TestClient, registered_user: User):
        payload = {
            "email": "john@example.com",
            "password": "IncorrectPassword999!",
        }

        response = client.post("/api/auth/login", json=payload)
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid email or password"

    def test_unknown_email(self, client: TestClient):
        payload = {
            "email": "nonexistent_user@example.com",
            "password": "SomePassword123!",
        }

        response = client.post("/api/auth/login", json=payload)
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid email or password"

    def test_authenticated_me_request(self, client: TestClient, registered_user: User):
        login_res = client.post(
            "/api/auth/login",
            json={"email": "john@example.com", "password": "ValidPassword123!"},
        )
        token = login_res.json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}
        me_res = client.get("/api/auth/me", headers=headers)
        assert me_res.status_code == 200

        data = me_res.json()
        assert data["id"] == registered_user.id
        assert data["email"] == registered_user.email
        assert data["name"] == registered_user.name
        assert data["role"] == "user"
        assert "password" not in data
        assert "password_hash" not in data

    def test_unauthenticated_request(self, client: TestClient):
        response = client.get("/api/auth/me")
        assert response.status_code == 401
        assert "missing" in response.json()["detail"].lower()

    def test_invalid_token(self, client: TestClient):
        headers = {"Authorization": "Bearer invalid.malformed.jwt.token"}
        response = client.get("/api/auth/me", headers=headers)
        assert response.status_code == 401
        assert "could not validate credentials" in response.json()["detail"].lower()

    def test_expired_token(self, client: TestClient, registered_user: User):
        expired_token = create_access_token(
            data={"sub": str(registered_user.id), "user_id": registered_user.id, "role": registered_user.role},
            expires_delta=timedelta(minutes=-10),
        )

        headers = {"Authorization": f"Bearer {expired_token}"}
        response = client.get("/api/auth/me", headers=headers)
        assert response.status_code == 401
        assert "expired" in response.json()["detail"].lower()

    def test_inactive_user_cannot_login_or_access_me(self, client: TestClient, db_session: Session):
        inactive_user = User(
            name="Inactive User",
            email="inactive@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=False,
        )
        db_session.add(inactive_user)
        db_session.commit()
        db_session.refresh(inactive_user)

        res = client.post(
            "/api/auth/login",
            json={"email": "inactive@example.com", "password": "Password123!"},
        )
        assert res.status_code == 403
        assert "inactive" in res.json()["detail"].lower()

        token = create_access_token(data={"sub": str(inactive_user.id), "user_id": inactive_user.id, "role": "user"})
        me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert me_res.status_code == 403
        assert "inactive" in me_res.json()["detail"].lower()

    def test_require_admin_dependency(self, client: TestClient, db_session: Session):
        @app.get("/api/test-admin-only")
        def admin_only_endpoint(admin: User = Depends(require_admin)):
            return {"admin": admin.email}

        reg_user = User(
            name="Regular User",
            email="regular@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=True,
        )
        admin_user = User(
            name="Admin User",
            email="admin@example.com",
            password_hash=hash_password("Password123!"),
            role="admin",
            is_active=True,
        )
        db_session.add_all([reg_user, admin_user])
        db_session.commit()

        user_token = create_access_token(data={"sub": str(reg_user.id), "user_id": reg_user.id, "role": "user"})
        res_user = client.get("/api/test-admin-only", headers={"Authorization": f"Bearer {user_token}"})
        assert res_user.status_code == 403
        assert "administrator" in res_user.json()["detail"].lower()

        admin_token = create_access_token(data={"sub": str(admin_user.id), "user_id": admin_user.id, "role": "admin"})
        res_admin = client.get("/api/test-admin-only", headers={"Authorization": f"Bearer {admin_token}"})
        assert res_admin.status_code == 200
        assert res_admin.json()["admin"] == "admin@example.com"
