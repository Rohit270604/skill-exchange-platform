import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.exchange import SkillExchange
from app.auth.security import create_access_token, hash_password


@pytest.fixture
def test_users(db_session: Session):
    user1 = User(
        name="Alice Developer",
        email="alice.test@example.com",
        phone="+1111111111",
        bio="Passionate Python developer",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
    )
    user2 = User(
        name="Bob Designer",
        email="bob.test@example.com",
        phone="+2222222222",
        bio="UI/UX Designer and Figma enthusiast",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
    )
    db_session.add(user1)
    db_session.add(user2)
    db_session.commit()
    db_session.refresh(user1)
    db_session.refresh(user2)
    return user1, user2


@pytest.fixture
def alice_auth_headers(test_users):
    user1, _ = test_users
    token = create_access_token(data={"sub": str(user1.id), "user_id": user1.id, "role": user1.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def bob_auth_headers(test_users):
    _, user2 = test_users
    token = create_access_token(data={"sub": str(user2.id), "user_id": user2.id, "role": user2.role})
    return {"Authorization": f"Bearer {token}"}


class TestModelReadability:

    def test_user_model_representation(self, db_session: Session):
        user = User(
            name="Charlie",
            email="charlie@example.com",
            password_hash="somehash",
            role="user",
            bio="Hello world",
        )
        assert "<User id=" in repr(user)
        assert "Charlie" in str(user)
        assert "charlie@example.com" in str(user)

        user_dict = user.to_dict()
        assert user_dict["name"] == "Charlie"
        assert "password_hash" not in user_dict

    def test_skill_model_representation(self):
        skill = Skill(name="Python", category="Programming & Tech", description="Backend language")
        assert "<Skill" in repr(skill)
        assert "Python" in str(skill)
        assert "[Programming & Tech]" in str(skill)

        skill_dict = skill.to_dict()
        assert skill_dict["name"] == "Python"
        assert skill_dict["category"] == "Programming & Tech"

    def test_user_skill_model_representation(self):
        us = UserSkill(user_id=1, skill_id=2, skill_type="offered", proficiency_level="Expert")
        assert "<UserSkill" in repr(us)
        assert us.to_dict()["skill_type"] == "offered"

    def test_exchange_model_representation(self):
        ex = SkillExchange(requester_id=1, receiver_id=2, status="pending")
        assert "<SkillExchange" in repr(ex)
        assert "Exchange #" in str(ex)
        assert ex.to_dict()["status"] == "pending"


class TestUserProfileModule:

    def test_list_members(self, client: TestClient, test_users):
        response = client.get("/api/users")
        assert response.status_code == 200
        users = response.json()
        assert len(users) >= 2
        emails = [u["email"] for u in users]
        assert "alice.test@example.com" in emails
        assert "bob.test@example.com" in emails

    def test_get_user_public_profile(self, client: TestClient, test_users):
        user1, _ = test_users
        response = client.get(f"/api/users/{user1.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["user"]["email"] == "alice.test@example.com"
        assert "offered_skills" in data
        assert "wanted_skills" in data

    def test_update_profile(self, client: TestClient, alice_auth_headers):
        payload = {
            "name": "Alice Updated",
            "bio": "Senior Python and AI Engineer",
            "phone": "+9999999999",
        }
        response = client.put("/api/users/profile", json=payload, headers=alice_auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "Alice Updated"
        assert data["bio"] == "Senior Python and AI Engineer"
        assert data["phone"] == "+9999999999"


class TestSkillsModule:

    def test_create_and_browse_skills(self, client: TestClient, alice_auth_headers):
        skill_payload = {
            "name": "FastAPI",
            "category": "Programming & Tech",
            "description": "High performance Python web framework",
        }
        create_res = client.post("/api/skills", json=skill_payload, headers=alice_auth_headers)
        assert create_res.status_code == 201
        skill = create_res.json()
        assert skill["name"] == "Fastapi"

        browse_res = client.get("/api/skills?search=FastAPI")
        assert browse_res.status_code == 200
        skills = browse_res.json()
        assert any(s["name"] == "Fastapi" for s in skills)

    def test_add_and_get_user_skills(self, client: TestClient, alice_auth_headers):
        offered_payload = {
            "skill_name": "Python Programming",
            "skill_type": "offered",
            "proficiency_level": "Expert",
            "notes": "5 years building backend services",
        }
        res_offered = client.post("/api/skills/my-skills", json=offered_payload, headers=alice_auth_headers)
        assert res_offered.status_code == 201
        data = res_offered.json()
        assert data["skill_type"] == "offered"
        skill_entry_id = data["id"]

        wanted_payload = {
            "skill_name": "React Frontend",
            "skill_type": "wanted",
            "proficiency_level": "Beginner",
            "notes": "Want to learn hooks and components",
        }
        res_wanted = client.post("/api/skills/my-skills", json=wanted_payload, headers=alice_auth_headers)
        assert res_wanted.status_code == 201

        my_skills_res = client.get("/api/skills/my-skills", headers=alice_auth_headers)
        assert my_skills_res.status_code == 200
        my_skills = my_skills_res.json()
        assert len(my_skills["offered_skills"]) >= 1
        assert len(my_skills["wanted_skills"]) >= 1

        del_res = client.delete(f"/api/skills/my-skills/{skill_entry_id}", headers=alice_auth_headers)
        assert del_res.status_code == 200


class TestExchangeModule:

    def test_exchange_lifecycle(
        self,
        client: TestClient,
        test_users,
        alice_auth_headers,
        bob_auth_headers,
    ):
        user1, user2 = test_users

        proposal = {
            "receiver_id": user2.id,
            "message": "Hey Bob! I can teach you Python if you help me learn Figma!",
        }
        res_create = client.post("/api/exchanges", json=proposal, headers=alice_auth_headers)
        assert res_create.status_code == 201
        exchange = res_create.json()
        assert exchange["requester_id"] == user1.id
        assert exchange["receiver_id"] == user2.id
        assert exchange["status"] == "pending"
        exchange_id = exchange["id"]

        res_bob_list = client.get("/api/exchanges", headers=bob_auth_headers)
        assert res_bob_list.status_code == 200
        bob_exchanges = res_bob_list.json()
        assert any(e["id"] == exchange_id for e in bob_exchanges)

        res_accept = client.patch(
            f"/api/exchanges/{exchange_id}/status",
            json={"status": "accepted"},
            headers=bob_auth_headers,
        )
        assert res_accept.status_code == 200
        assert res_accept.json()["status"] == "accepted"

        res_complete = client.patch(
            f"/api/exchanges/{exchange_id}/status",
            json={"status": "completed"},
            headers=alice_auth_headers,
        )
        assert res_complete.status_code == 200
        assert res_complete.json()["status"] == "completed"

    def test_prevent_self_exchange(self, client: TestClient, test_users, alice_auth_headers):
        user1, _ = test_users
        proposal = {
            "receiver_id": user1.id,
            "message": "Exchanging with myself should fail",
        }
        res = client.post("/api/exchanges", json=proposal, headers=alice_auth_headers)
        assert res.status_code == 400
        assert "cannot create a skill exchange request with yourself" in res.json()["detail"].lower()
