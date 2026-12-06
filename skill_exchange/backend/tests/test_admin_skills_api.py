import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.auth.security import create_access_token, hash_password


@pytest.fixture
def rbac_users(db_session: Session):
    admin = User(
        name="Admin Supervisor",
        email="admin@example.com",
        phone="+1000000000",
        bio="System Administrator",
        password_hash=hash_password("AdminPass123!"),
        role="admin",
        is_active=True,
    )
    normal = User(
        name="Regular Member",
        email="member@example.com",
        phone="+1111111111",
        bio="Skill learner",
        password_hash=hash_password("MemberPass123!"),
        role="user",
        is_active=True,
    )
    inactive_admin = User(
        name="Former Admin",
        email="former.admin@example.com",
        phone="+1222222222",
        bio="Deactivated Admin",
        password_hash=hash_password("AdminPass123!"),
        role="admin",
        is_active=False,
    )
    db_session.add_all([admin, normal, inactive_admin])
    db_session.commit()
    db_session.refresh(admin)
    db_session.refresh(normal)
    db_session.refresh(inactive_admin)
    return admin, normal, inactive_admin


@pytest.fixture
def admin_headers(rbac_users):
    admin, _, _ = rbac_users
    token = create_access_token(data={"sub": str(admin.id), "user_id": admin.id, "role": admin.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_headers(rbac_users):
    _, normal, _ = rbac_users
    token = create_access_token(data={"sub": str(normal.id), "user_id": normal.id, "role": normal.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def inactive_admin_headers(rbac_users):
    _, _, inactive_admin = rbac_users
    token = create_access_token(data={"sub": str(inactive_admin.id), "user_id": inactive_admin.id, "role": inactive_admin.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_skill(db_session: Session):
    skill = Skill(
        name="Solidity",
        category="Blockchain",
        description="Smart contract programming language for Ethereum",
        is_active=True,
    )
    db_session.add(skill)
    db_session.commit()
    db_session.refresh(skill)
    return skill


# =============================================================================
# 1. Access Control Tests: Admin vs Normal User vs Unauthenticated
# =============================================================================
class TestAdminSkillAccessControl:

    def test_unauthenticated_access_returns_401(self, client: TestClient, sample_skill):
        # POST
        res_post = client.post("/api/admin/skills", json={"name": "GraphQL"})
        assert res_post.status_code == 401

        # PUT
        res_put = client.put(f"/api/admin/skills/{sample_skill.id}", json={"name": "Solidity v2"})
        assert res_put.status_code == 401

        # DELETE
        res_del = client.delete(f"/api/admin/skills/{sample_skill.id}")
        assert res_del.status_code == 401

    def test_normal_user_access_returns_403(self, client: TestClient, sample_skill, user_headers):
        # POST
        res_post = client.post("/api/admin/skills", json={"name": "GraphQL"}, headers=user_headers)
        assert res_post.status_code == 403
        assert "administrator access required" in res_post.json()["detail"].lower()

        # PUT
        res_put = client.put(f"/api/admin/skills/{sample_skill.id}", json={"name": "Solidity v2"}, headers=user_headers)
        assert res_put.status_code == 403
        assert "administrator access required" in res_put.json()["detail"].lower()

        # DELETE
        res_del = client.delete(f"/api/admin/skills/{sample_skill.id}", headers=user_headers)
        assert res_del.status_code == 403
        assert "administrator access required" in res_del.json()["detail"].lower()

    def test_inactive_admin_returns_403(self, client: TestClient, inactive_admin_headers):
        res = client.post("/api/admin/skills", json={"name": "GraphQL"}, headers=inactive_admin_headers)
        assert res.status_code == 403
        assert "inactive" in res.json()["detail"].lower()


# =============================================================================
# 2. Skill Creation Tests (`POST /api/admin/skills`)
# =============================================================================
class TestAdminCreateSkill:

    def test_admin_can_create_skill_successfully(self, client: TestClient, admin_headers):
        payload = {
            "name": "Rust",
            "category": "Systems Programming",
            "description": "Blazingly fast and memory-efficient language",
            "is_active": True,
        }
        response = client.post("/api/admin/skills", json=payload, headers=admin_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["id"] is not None
        assert data["name"] == "Rust"
        assert data["category"] == "Systems Programming"
        assert data["description"] == "Blazingly fast and memory-efficient language"
        assert data["is_active"] is True

        # Verify skill is immediately accessible in catalog
        get_res = client.get(f"/api/skills/{data['id']}")
        assert get_res.status_code == 200
        assert get_res.json()["name"] == "Rust"

    def test_admin_create_skill_name_validation(self, client: TestClient, admin_headers):
        # Empty string
        res_empty = client.post("/api/admin/skills", json={"name": ""}, headers=admin_headers)
        assert res_empty.status_code == 422

        # Whitespace string
        res_ws = client.post("/api/admin/skills", json={"name": "    "}, headers=admin_headers)
        assert res_ws.status_code == 422

    def test_admin_create_skill_prevents_duplicate(self, client: TestClient, admin_headers):
        payload = {
            "name": "Kubernetes",
            "category": "DevOps",
            "description": "Container orchestration",
        }
        res1 = client.post("/api/admin/skills", json=payload, headers=admin_headers)
        assert res1.status_code == 201

        # Duplicate with identical name
        res2 = client.post("/api/admin/skills", json=payload, headers=admin_headers)
        assert res2.status_code == 409
        assert "already exists" in res2.json()["detail"].lower()

        # Duplicate with different casing (e.g. 'kubernetes' vs 'Kubernetes')
        res3 = client.post("/api/admin/skills", json={"name": "kubernetes"}, headers=admin_headers)
        assert res3.status_code == 409
        assert "already exists" in res3.json()["detail"].lower()


# =============================================================================
# 3. Skill Update Tests (`PUT /api/admin/skills/{skill_id}`)
# =============================================================================
class TestAdminUpdateSkill:

    def test_admin_can_update_skill_fields(self, client: TestClient, sample_skill, admin_headers):
        payload = {
            "name": "Solidity Smart Contracts",
            "category": "Web3 & Blockchain",
            "description": "Updated description for Ethereum EVM development",
        }
        response = client.put(f"/api/admin/skills/{sample_skill.id}", json=payload, headers=admin_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == sample_skill.id
        assert data["name"] == "Solidity Smart Contracts"
        assert data["category"] == "Web3 & Blockchain"
        assert data["description"] == "Updated description for Ethereum EVM development"

    def test_admin_update_skill_deactivate_and_reactivate(self, client: TestClient, sample_skill, admin_headers):
        # 1. Deactivate via PUT
        res_deact = client.put(f"/api/admin/skills/{sample_skill.id}", json={"is_active": False}, headers=admin_headers)
        assert res_deact.status_code == 200
        assert res_deact.json()["is_active"] is False

        # Verify not in public active catalog
        browse_res = client.get("/api/skills")
        assert not any(s["id"] == sample_skill.id for s in browse_res.json())

        # 2. Reactivate via PUT
        res_react = client.put(f"/api/admin/skills/{sample_skill.id}", json={"is_active": True}, headers=admin_headers)
        assert res_react.status_code == 200
        assert res_react.json()["is_active"] is True

        # Verify back in public active catalog
        browse_after = client.get("/api/skills")
        assert any(s["id"] == sample_skill.id for s in browse_after.json())

    def test_admin_update_skill_duplicate_name_conflict(self, client: TestClient, db_session: Session, admin_headers):
        s1 = Skill(name="Kafka", category="Messaging")
        s2 = Skill(name="RabbitMQ", category="Messaging")
        db_session.add_all([s1, s2])
        db_session.commit()
        db_session.refresh(s1)
        db_session.refresh(s2)

        # Attempt to rename RabbitMQ to Kafka
        res = client.put(f"/api/admin/skills/{s2.id}", json={"name": "Kafka"}, headers=admin_headers)
        assert res.status_code == 409
        assert "another skill" in res.json()["detail"].lower()

    def test_admin_update_nonexistent_skill_404(self, client: TestClient, admin_headers):
        response = client.put("/api/admin/skills/999999", json={"name": "Ghosts"}, headers=admin_headers)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_admin_update_invalid_id_format(self, client: TestClient, admin_headers):
        response = client.put("/api/admin/skills/invalid_id", json={"name": "New"}, headers=admin_headers)
        assert response.status_code == 422


# =============================================================================
# 4. Skill Deactivation / Deletion Tests (`DELETE /api/admin/skills/{skill_id}`)
# =============================================================================
class TestAdminDeactivateSkill:

    def test_admin_deactivate_skill_sets_inactive(self, client: TestClient, db_session: Session, admin_headers):
        skill = Skill(name="Pascal", category="Legacy", is_active=True)
        db_session.add(skill)
        db_session.commit()
        db_session.refresh(skill)

        # DELETE should deactivate (is_active = False)
        response = client.delete(f"/api/admin/skills/{skill.id}", headers=admin_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["skill_id"] == skill.id
        assert data["is_active"] is False
        assert "deactivated" in data["message"].lower()

        # Database record must still exist with is_active = False
        db_session.expire_all()
        persisted = db_session.query(Skill).filter(Skill.id == skill.id).first()
        assert persisted is not None
        assert persisted.is_active is False

        # Must not be returned in public catalog
        pub_res = client.get("/api/skills")
        assert not any(s["id"] == skill.id for s in pub_res.json())

        # But must be visible in admin skills listing
        admin_list = client.get("/api/admin/skills", headers=admin_headers)
        assert admin_list.status_code == 200
        assert any(s["id"] == skill.id and s["is_active"] is False for s in admin_list.json())

    def test_admin_deactivate_skill_in_use_preserves_user_relationships(
        self,
        client: TestClient,
        db_session: Session,
        admin_headers,
        rbac_users,
    ):
        _, normal_user, _ = rbac_users
        skill = Skill(name="Perl", category="Scripting", is_active=True)
        db_session.add(skill)
        db_session.commit()
        db_session.refresh(skill)

        # Associate skill with normal user
        user_skill = UserSkill(
            user_id=normal_user.id,
            skill_id=skill.id,
            skill_type="offered",
            proficiency_level="Expert",
        )
        db_session.add(user_skill)
        db_session.commit()

        # Admin calls delete/deactivate
        response = client.delete(f"/api/admin/skills/{skill.id}", headers=admin_headers)
        assert response.status_code == 200
        assert response.json()["is_active"] is False

        # Verify user relationship was preserved and not broken
        db_session.expire_all()
        us_check = db_session.query(UserSkill).filter(UserSkill.skill_id == skill.id).first()
        assert us_check is not None
        assert us_check.user_id == normal_user.id

    def test_admin_delete_nonexistent_skill_404(self, client: TestClient, admin_headers):
        response = client.delete("/api/admin/skills/999999", headers=admin_headers)
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    def test_admin_delete_zero_or_negative_id(self, client: TestClient, admin_headers):
        res_zero = client.delete("/api/admin/skills/0", headers=admin_headers)
        assert res_zero.status_code == 422

        res_neg = client.delete("/api/admin/skills/-1", headers=admin_headers)
        assert res_neg.status_code == 422
