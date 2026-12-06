import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.profile import Profile
from app.models.skill import Skill, UserSkill
from app.auth.security import create_access_token, hash_password


@pytest.fixture
def profile_test_users(db_session: Session):
    user1 = User(
        name="Diana Prince",
        email="diana@example.com",
        phone="+1555123456",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
    )
    user2 = User(
        name="Bruce Wayne",
        email="bruce@example.com",
        phone="+1555987654",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
    )
    inactive_user = User(
        name="Inactive Person",
        email="inactive@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=False,
    )
    db_session.add_all([user1, user2, inactive_user])
    db_session.commit()
    db_session.refresh(user1)
    db_session.refresh(user2)
    db_session.refresh(inactive_user)

    # Add initial profile for user1
    profile1 = Profile(
        user_id=user1.id,
        bio="Archivist and software engineer",
        experience_level="Advanced",
        location="Themyscira / London",
        learning_goals="Learn Cloud Architecture",
        profile_photo_url="https://example.com/diana.jpg",
    )
    db_session.add(profile1)

    # Add some skills for user1
    skill_py = Skill(name="Python Backend", category="Programming & Tech")
    skill_k8s = Skill(name="Kubernetes", category="DevOps")
    db_session.add_all([skill_py, skill_k8s])
    db_session.commit()

    us_offered = UserSkill(
        user_id=user1.id,
        skill_id=skill_py.id,
        skill_type="offered",
        proficiency_level="Expert",
    )
    us_wanted = UserSkill(
        user_id=user1.id,
        skill_id=skill_k8s.id,
        skill_type="wanted",
        proficiency_level="Beginner",
    )
    db_session.add_all([us_offered, us_wanted])
    db_session.commit()

    return user1, user2, inactive_user


@pytest.fixture
def diana_headers(profile_test_users):
    user1, _, _ = profile_test_users
    token = create_access_token(data={"sub": str(user1.id), "user_id": user1.id, "role": user1.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def bruce_headers(profile_test_users):
    _, user2, _ = profile_test_users
    token = create_access_token(data={"sub": str(user2.id), "user_id": user2.id, "role": user2.role})
    return {"Authorization": f"Bearer {token}"}


class TestProfileAPI:

    def test_get_my_profile_authenticated(self, client: TestClient, profile_test_users, diana_headers):
        user1, _, _ = profile_test_users
        response = client.get("/api/profile/me", headers=diana_headers)
        assert response.status_code == 200
        data = response.json()

        # Check user info
        assert data["id"] == user1.id
        assert data["name"] == "Diana Prince"
        assert data["email"] == "diana@example.com"
        assert data["phone"] == "+1555123456"

        # Check profile fields
        assert data["bio"] == "Archivist and software engineer"
        assert data["experience_level"] == "Advanced"
        assert data["location"] == "Themyscira / London"
        assert data["learning_goals"] == "Learn Cloud Architecture"
        assert data["profile_photo_url"] == "https://example.com/diana.jpg"

        # Check skills
        assert len(data["offered_skills"]) == 1
        assert data["offered_skills"][0]["skill_name"] == "Python Backend"
        assert len(data["wanted_skills"]) == 1
        assert data["wanted_skills"][0]["skill_name"] == "Kubernetes"

        # Ensure password_hash is never exposed
        assert "password_hash" not in data
        assert "password" not in data
        if "profile" in data and data["profile"]:
            assert "password_hash" not in data["profile"]

    def test_get_my_profile_unauthenticated(self, client: TestClient):
        response = client.get("/api/profile/me")
        assert response.status_code == 401

    def test_get_my_profile_invalid_token(self, client: TestClient):
        response = client.get("/api/profile/me", headers={"Authorization": "Bearer invalid_garbage_token"})
        assert response.status_code == 401

    def test_update_my_profile_authenticated(self, client: TestClient, diana_headers):
        payload = {
            "name": "Diana of Themyscira",
            "phone": "+1999888777",
            "bio": "Justice League Co-founder & Tech Enthusiast",
            "experience_level": "Expert",
            "location": "Gateway City",
            "learning_goals": "Master Distributed Systems & AI/ML",
            "profile_photo_url": "https://example.com/new_diana.png",
        }
        response = client.put("/api/profile/me", json=payload, headers=diana_headers)
        assert response.status_code == 200
        data = response.json()

        assert data["name"] == "Diana of Themyscira"
        assert data["phone"] == "+1999888777"
        assert data["bio"] == "Justice League Co-founder & Tech Enthusiast"
        assert data["experience_level"] == "Expert"
        assert data["location"] == "Gateway City"
        assert data["learning_goals"] == "Master Distributed Systems & AI/ML"
        assert data["profile_photo_url"] == "https://example.com/new_diana.png"

        # Password hash never exposed
        assert "password_hash" not in data

        # Verify GET returns updated data
        get_res = client.get("/api/profile/me", headers=diana_headers)
        assert get_res.status_code == 200
        get_data = get_res.json()
        assert get_data["name"] == "Diana of Themyscira"
        assert get_data["bio"] == "Justice League Co-founder & Tech Enthusiast"

    def test_update_my_profile_unauthenticated(self, client: TestClient):
        response = client.put("/api/profile/me", json={"name": "Hacker"})
        assert response.status_code == 401

    def test_user_can_modify_only_their_own_profile(
        self,
        client: TestClient,
        profile_test_users,
        diana_headers,
        bruce_headers,
    ):
        user1, user2, _ = profile_test_users

        # Bruce updates his own profile
        bruce_payload = {
            "name": "Bruce Wayne (Batman)",
            "bio": "Detective and martial artist",
            "location": "Gotham City",
            "experience_level": "Expert",
        }
        res_bruce = client.put("/api/profile/me", json=bruce_payload, headers=bruce_headers)
        assert res_bruce.status_code == 200
        assert res_bruce.json()["name"] == "Bruce Wayne (Batman)"
        assert res_bruce.json()["id"] == user2.id

        # Verify Diana's profile remained completely unchanged
        res_diana = client.get("/api/profile/me", headers=diana_headers)
        assert res_diana.status_code == 200
        assert res_diana.json()["name"] == "Diana Prince"
        assert res_diana.json()["id"] == user1.id

    def test_update_my_profile_validation_errors(self, client: TestClient, diana_headers):
        # Name too short (< 2 chars)
        res_short = client.put("/api/profile/me", json={"name": "A"}, headers=diana_headers)
        assert res_short.status_code == 422

        # Empty name
        res_empty = client.put("/api/profile/me", json={"name": "   "}, headers=diana_headers)
        assert res_empty.status_code == 422

    def test_get_public_user_profile(self, client: TestClient, profile_test_users):
        user1, _, _ = profile_test_users

        # Unauthenticated public request
        response = client.get(f"/api/users/{user1.id}")
        assert response.status_code == 200
        data = response.json()

        assert "user" in data
        assert data["user"]["id"] == user1.id
        assert data["user"]["name"] == "Diana Prince"
        assert data["user"]["bio"] == "Archivist and software engineer"
        assert "password_hash" not in data["user"]
        assert "password" not in data["user"]

        assert "offered_skills" in data
        assert "wanted_skills" in data
        assert len(data["offered_skills"]) >= 1

    def test_get_public_user_profile_not_found(self, client: TestClient):
        response = client.get("/api/users/999999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_get_public_user_profile_inactive_user(self, client: TestClient, profile_test_users):
        _, _, inactive_user = profile_test_users
        response = client.get(f"/api/users/{inactive_user.id}")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()
