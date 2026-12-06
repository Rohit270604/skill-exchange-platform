import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.auth.security import create_access_token, hash_password


@pytest.fixture
def auth_users(db_session: Session):
    user1 = User(
        name="Elena Rostova",
        email="elena@example.com",
        phone="+1234567890",
        bio="Full-stack engineer",
        password_hash=hash_password("SecurePass123!"),
        role="user",
        is_active=True,
    )
    user2 = User(
        name="Marcus Vance",
        email="marcus@example.com",
        phone="+1987654321",
        bio="Mobile and UI developer",
        password_hash=hash_password("SecurePass123!"),
        role="user",
        is_active=True,
    )
    db_session.add_all([user1, user2])
    db_session.commit()
    db_session.refresh(user1)
    db_session.refresh(user2)
    return user1, user2


@pytest.fixture
def elena_headers(auth_users):
    user1, _ = auth_users
    token = create_access_token(data={"sub": str(user1.id), "user_id": user1.id, "role": user1.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def marcus_headers(auth_users):
    _, user2 = auth_users
    token = create_access_token(data={"sub": str(user2.id), "user_id": user2.id, "role": user2.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def catalog_skills(db_session: Session):
    skills = [
        Skill(name="Python", category="Programming", description="Dynamic language for backend and AI"),
        Skill(name="React", category="Web Development", description="Frontend component UI library"),
        Skill(name="PostgreSQL", category="Database", description="Relational database management"),
        Skill(name="Docker", category="DevOps", description="Containerization platform"),
        Skill(name="Machine Learning", category="Artificial Intelligence", description="Algorithms that learn from data"),
    ]
    db_session.add_all(skills)
    db_session.commit()
    for s in skills:
        db_session.refresh(s)
    return {s.name: s for s in skills}


# =============================================================================
# 1. GET /api/skills
# =============================================================================
class TestGetSkillsCatalog:

    def test_get_skills_returns_all(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 5
        names = [s["name"] for s in data]
        assert "Python" in names
        assert "React" in names
        assert any(n.lower() == "postgresql" for n in names)


    def test_get_skills_with_category_filter(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills?category=Programming")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        assert all(s["category"] == "Programming" for s in data)

    def test_get_skills_with_limit(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills?limit=2")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2


# =============================================================================
# 2. GET /api/skills/search?q=
# =============================================================================
class TestSearchSkills:

    def test_search_skills_by_name(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/search?q=python")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["name"] == "Python"

    def test_search_skills_by_category(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/search?q=devops")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["name"] == "Docker"
        assert data[0]["category"] == "DevOps"

    def test_search_skills_by_description(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/search?q=containerization")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 1
        assert data[0]["name"] == "Docker"

    def test_search_skills_empty_query(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/search?q=")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 5

    def test_search_skills_no_match(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/search?q=NonExistentSkill123")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 0


# =============================================================================
# 3. GET /api/skills/categories
# =============================================================================
class TestGetSkillCategories:

    def test_get_categories_returns_list_of_strings(self, client: TestClient, catalog_skills):
        response = client.get("/api/skills/categories")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 4
        # Check all items are strings and unique
        assert all(isinstance(c, str) for c in data)
        assert len(data) == len(set(data))
        # Ensure our catalog categories are included
        assert "Programming" in data
        assert "Web Development" in data
        assert "Database" in data
        assert "DevOps" in data


# =============================================================================
# 4. GET /api/skills/{skill_id}
# =============================================================================
class TestGetSkillById:

    def test_get_skill_by_valid_id(self, client: TestClient, catalog_skills):
        python_skill = catalog_skills["Python"]
        response = client.get(f"/api/skills/{python_skill.id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == python_skill.id
        assert data["name"] == "Python"
        assert data["category"] == "Programming"
        assert data["description"] == python_skill.description
        assert data["is_active"] is True

    def test_get_skill_by_nonexistent_id_404(self, client: TestClient):
        response = client.get("/api/skills/999999")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_get_skill_by_invalid_id_format(self, client: TestClient):
        response = client.get("/api/skills/abc")
        assert response.status_code == 422

    def test_get_skill_by_zero_or_negative_id(self, client: TestClient):
        response = client.get("/api/skills/0")
        assert response.status_code == 422


# =============================================================================
# 5. POST /api/profile/me/skills/known
# =============================================================================
class TestAddProfileKnownSkills:

    def test_add_known_skill_unauthenticated_401(self, client: TestClient, catalog_skills):
        python = catalog_skills["Python"]
        response = client.post("/api/profile/me/skills/known", json={"skill_id": python.id})
        assert response.status_code == 401

    def test_add_known_skill_by_id(self, client: TestClient, catalog_skills, elena_headers):
        python = catalog_skills["Python"]
        payload = {
            "skill_id": python.id,
            "proficiency_level": "Advanced",
            "notes": "5 years building microservices",
        }
        response = client.post("/api/profile/me/skills/known", json=payload, headers=elena_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["skill_id"] == python.id
        assert data["skill_name"] == "Python"
        assert data["skill_category"] == "Programming"
        assert data["skill_type"] == "known"
        assert data["proficiency_level"] == "Advanced"
        assert data["notes"] == "5 years building microservices"
        assert "id" in data

    def test_add_known_skill_by_name_autocreates_skill(self, client: TestClient, elena_headers):
        payload = {
            "skill_name": "Kubernetes",
            "proficiency_level": "Intermediate",
            "notes": "Cluster administration",
        }
        response = client.post("/api/profile/me/skills/known", json=payload, headers=elena_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["skill_name"] == "Kubernetes"
        assert data["skill_type"] == "known"

        # Verify it was added to skills catalog
        skill_res = client.get(f"/api/skills/{data['skill_id']}")
        assert skill_res.status_code == 200
        assert skill_res.json()["name"] == "Kubernetes"

    def test_add_known_skill_invalid_id_400(self, client: TestClient, elena_headers):
        response = client.post("/api/profile/me/skills/known", json={"skill_id": -5}, headers=elena_headers)
        assert response.status_code == 400
        assert "invalid skill id" in response.json()["detail"].lower()

    def test_add_known_skill_nonexistent_id_404(self, client: TestClient, elena_headers):
        response = client.post("/api/profile/me/skills/known", json={"skill_id": 999999}, headers=elena_headers)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_add_known_skill_empty_payload_400(self, client: TestClient, elena_headers):
        response = client.post("/api/profile/me/skills/known", json={}, headers=elena_headers)
        assert response.status_code == 400
        assert "either" in response.json()["detail"].lower()

    def test_add_known_skill_prevent_duplicate_409(self, client: TestClient, catalog_skills, elena_headers):
        python = catalog_skills["Python"]
        # First add succeeds
        res1 = client.post("/api/profile/me/skills/known", json={"skill_id": python.id}, headers=elena_headers)
        assert res1.status_code == 201

        # Second add of the same skill must be rejected with 409
        res2 = client.post("/api/profile/me/skills/known", json={"skill_id": python.id}, headers=elena_headers)
        assert res2.status_code == 409
        assert "already" in res2.json()["detail"].lower()

    def test_user_can_have_multiple_known_skills(self, client: TestClient, catalog_skills, elena_headers):
        python = catalog_skills["Python"]
        react = catalog_skills["React"]
        docker = catalog_skills["Docker"]

        # Add 3 distinct skills
        client.post("/api/profile/me/skills/known", json={"skill_id": python.id}, headers=elena_headers)
        client.post("/api/profile/me/skills/known", json={"skill_id": react.id}, headers=elena_headers)
        client.post("/api/profile/me/skills/known", json={"skill_id": docker.id}, headers=elena_headers)

        # Retrieve profile known skills
        get_res = client.get("/api/profile/me/skills/known", headers=elena_headers)
        assert get_res.status_code == 200
        data = get_res.json()
        assert len(data) == 3
        added_names = {s["skill_name"] for s in data}
        assert added_names == {"Python", "React", "Docker"}


# =============================================================================
# 6. DELETE /api/profile/me/skills/known/{skill_id}
# =============================================================================
class TestDeleteProfileKnownSkills:

    def test_delete_known_skill_unauthenticated_401(self, client: TestClient, catalog_skills):
        python = catalog_skills["Python"]
        response = client.delete(f"/api/profile/me/skills/known/{python.id}")
        assert response.status_code == 401

    def test_delete_known_skill_success(self, client: TestClient, catalog_skills, elena_headers):
        python = catalog_skills["Python"]
        # Add first
        add_res = client.post("/api/profile/me/skills/known", json={"skill_id": python.id}, headers=elena_headers)
        assert add_res.status_code == 201

        # Delete by skill_id
        del_res = client.delete(f"/api/profile/me/skills/known/{python.id}", headers=elena_headers)
        assert del_res.status_code == 200
        data = del_res.json()
        assert "message" in data
        assert data["skill_id"] == python.id

        # Verify it is no longer in known skills
        list_res = client.get("/api/profile/me/skills/known", headers=elena_headers)
        assert list_res.status_code == 200
        names = [s["skill_name"] for s in list_res.json()]
        assert "Python" not in names

    def test_delete_known_skill_not_associated_404(self, client: TestClient, catalog_skills, elena_headers):
        # Python is in catalog, but Elena has not added it
        python = catalog_skills["Python"]
        response = client.delete(f"/api/profile/me/skills/known/{python.id}", headers=elena_headers)
        assert response.status_code == 404
        assert "not in your known skills list" in response.json()["detail"].lower()

    def test_delete_known_skill_nonexistent_id_404(self, client: TestClient, elena_headers):
        response = client.delete("/api/profile/me/skills/known/999999", headers=elena_headers)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()


# =============================================================================
# 7. POST /api/profile/me/skills/wanted
# =============================================================================
class TestAddProfileWantedSkills:

    def test_add_wanted_skill_unauthenticated_401(self, client: TestClient, catalog_skills):
        ml = catalog_skills["Machine Learning"]
        response = client.post("/api/profile/me/skills/wanted", json={"skill_id": ml.id})
        assert response.status_code == 401

    def test_add_wanted_skill_by_id(self, client: TestClient, catalog_skills, elena_headers):
        ml = catalog_skills["Machine Learning"]
        payload = {
            "skill_id": ml.id,
            "proficiency_level": "Beginner",
            "notes": "Want to build LLM applications",
        }
        response = client.post("/api/profile/me/skills/wanted", json=payload, headers=elena_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["skill_id"] == ml.id
        assert data["skill_name"] == "Machine Learning"
        assert data["skill_category"] == "Artificial Intelligence"
        assert data["skill_type"] == "wanted"
        assert data["proficiency_level"] == "Beginner"
        assert data["notes"] == "Want to build LLM applications"

    def test_add_wanted_skill_by_name_autocreates_skill(self, client: TestClient, elena_headers):
        payload = {
            "skill_name": "Rust Programming",
            "proficiency_level": "Beginner",
            "notes": "Learning systems programming",
        }
        response = client.post("/api/profile/me/skills/wanted", json=payload, headers=elena_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["skill_name"] == "Rust Programming"
        assert data["skill_type"] == "wanted"

    def test_add_wanted_skill_invalid_id_400(self, client: TestClient, elena_headers):
        response = client.post("/api/profile/me/skills/wanted", json={"skill_id": -2}, headers=elena_headers)
        assert response.status_code == 400

    def test_add_wanted_skill_nonexistent_id_404(self, client: TestClient, elena_headers):
        response = client.post("/api/profile/me/skills/wanted", json={"skill_id": 888888}, headers=elena_headers)
        assert response.status_code == 404

    def test_add_wanted_skill_prevent_duplicate_409(self, client: TestClient, catalog_skills, elena_headers):
        postgres = catalog_skills["PostgreSQL"]
        res1 = client.post("/api/profile/me/skills/wanted", json={"skill_id": postgres.id}, headers=elena_headers)
        assert res1.status_code == 201

        # Second add should fail with 409
        res2 = client.post("/api/profile/me/skills/wanted", json={"skill_id": postgres.id}, headers=elena_headers)
        assert res2.status_code == 409
        assert "already" in res2.json()["detail"].lower()

    def test_user_can_have_multiple_wanted_skills(self, client: TestClient, catalog_skills, elena_headers):
        react = catalog_skills["React"]
        ml = catalog_skills["Machine Learning"]

        client.post("/api/profile/me/skills/wanted", json={"skill_id": react.id}, headers=elena_headers)
        client.post("/api/profile/me/skills/wanted", json={"skill_id": ml.id}, headers=elena_headers)

        get_res = client.get("/api/profile/me/skills/wanted", headers=elena_headers)
        assert get_res.status_code == 200
        data = get_res.json()
        assert len(data) == 2
        names = {s["skill_name"] for s in data}
        assert names == {"React", "Machine Learning"}


# =============================================================================
# 8. DELETE /api/profile/me/skills/wanted/{skill_id}
# =============================================================================
class TestDeleteProfileWantedSkills:

    def test_delete_wanted_skill_unauthenticated_401(self, client: TestClient, catalog_skills):
        ml = catalog_skills["Machine Learning"]
        response = client.delete(f"/api/profile/me/skills/wanted/{ml.id}")
        assert response.status_code == 401

    def test_delete_wanted_skill_success(self, client: TestClient, catalog_skills, elena_headers):
        ml = catalog_skills["Machine Learning"]
        # Add first
        add_res = client.post("/api/profile/me/skills/wanted", json={"skill_id": ml.id}, headers=elena_headers)
        assert add_res.status_code == 201

        # Delete by skill_id
        del_res = client.delete(f"/api/profile/me/skills/wanted/{ml.id}", headers=elena_headers)
        assert del_res.status_code == 200
        data = del_res.json()
        assert "message" in data
        assert data["skill_id"] == ml.id

        # Verify it is no longer in wanted skills
        list_res = client.get("/api/profile/me/skills/wanted", headers=elena_headers)
        assert list_res.status_code == 200
        names = [s["skill_name"] for s in list_res.json()]
        assert "Machine Learning" not in names

    def test_delete_wanted_skill_not_associated_404(self, client: TestClient, catalog_skills, elena_headers):
        ml = catalog_skills["Machine Learning"]
        response = client.delete(f"/api/profile/me/skills/wanted/{ml.id}", headers=elena_headers)
        assert response.status_code == 404
        assert "not in your wanted skills list" in response.json()["detail"].lower()

    def test_delete_wanted_skill_nonexistent_id_404(self, client: TestClient, elena_headers):
        response = client.delete("/api/profile/me/skills/wanted/999999", headers=elena_headers)
        assert response.status_code == 404


# =============================================================================
# 9. Coexistence and Profile Integration
# =============================================================================
class TestSkillsProfileIntegration:

    def test_multiple_known_and_wanted_skills_on_full_profile(
        self,
        client: TestClient,
        catalog_skills,
        elena_headers,
    ):
        python = catalog_skills["Python"]
        docker = catalog_skills["Docker"]
        react = catalog_skills["React"]
        ml = catalog_skills["Machine Learning"]

        # Add 2 known skills
        client.post("/api/profile/me/skills/known", json={"skill_id": python.id}, headers=elena_headers)
        client.post("/api/profile/me/skills/known", json={"skill_id": docker.id}, headers=elena_headers)

        # Add 2 wanted skills
        client.post("/api/profile/me/skills/wanted", json={"skill_id": react.id}, headers=elena_headers)
        client.post("/api/profile/me/skills/wanted", json={"skill_id": ml.id}, headers=elena_headers)

        # Fetch full profile via GET /api/profile/me
        profile_res = client.get("/api/profile/me", headers=elena_headers)
        assert profile_res.status_code == 200
        profile_data = profile_res.json()

        assert len(profile_data["offered_skills"]) == 2
        assert len(profile_data["wanted_skills"]) == 2

        known_names = {s["skill_name"] for s in profile_data["offered_skills"]}
        wanted_names = {s["skill_name"] for s in profile_data["wanted_skills"]}

        assert known_names == {"Python", "Docker"}
        assert wanted_names == {"React", "Machine Learning"}

        # Delete 1 known skill
        del_known = client.delete(f"/api/profile/me/skills/known/{python.id}", headers=elena_headers)
        assert del_known.status_code == 200

        # Verify only Docker remains in known, wanted skills are untouched
        profile_after = client.get("/api/profile/me", headers=elena_headers).json()
        assert len(profile_after["offered_skills"]) == 1
        assert profile_after["offered_skills"][0]["skill_name"] == "Docker"
        assert len(profile_after["wanted_skills"]) == 2
