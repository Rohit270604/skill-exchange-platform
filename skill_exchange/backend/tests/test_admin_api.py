import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.connection import ConnectionRequest, ConnectionStatus
from app.models.profile import Profile
from app.auth.security import create_access_token, hash_password

STATIC_HASH = hash_password("AdminPass123!")


@pytest.fixture
def admin_user(db_session: Session):
    admin = User(
        name="Super Admin",
        email="super.admin@example.com",
        phone="+1000000000",
        bio="System Administrator",
        password_hash=STATIC_HASH,
        role="admin",
        is_active=True,
        is_blocked=False,
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture
def normal_user(db_session: Session):
    user = User(
        name="Jane Regular",
        email="jane.regular@example.com",
        phone="+1111111111",
        bio="Regular User",
        password_hash=STATIC_HASH,
        role="user",
        is_active=True,
        is_blocked=False,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def inactive_admin_user(db_session: Session):
    user = User(
        name="Inactive Admin",
        email="inactive.admin@example.com",
        phone="+1222222222",
        bio="Deactivated Admin",
        password_hash=STATIC_HASH,
        role="admin",
        is_active=False,
        is_blocked=False,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def admin_headers(admin_user: User):
    token = create_access_token(data={"sub": str(admin_user.id), "user_id": admin_user.id, "role": admin_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def normal_headers(normal_user: User):
    token = create_access_token(data={"sub": str(normal_user.id), "user_id": normal_user.id, "role": normal_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def inactive_admin_headers(inactive_admin_user: User):
    token = create_access_token(data={"sub": str(inactive_admin_user.id), "user_id": inactive_admin_user.id, "role": inactive_admin_user.role})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def populated_users(db_session: Session, admin_user: User, normal_user: User):
    """Seed multiple users for testing listing, search, pagination, and statistics."""
    u1 = User(
        name="Alice Walker",
        email="alice.walker@example.com",
        phone="+1234567890",
        bio="Graphic Designer",
        password_hash=STATIC_HASH,
        role="user",
        is_active=True,
        is_blocked=False,
    )
    u2 = User(
        name="Bob Smith",
        email="bob.smith@example.com",
        phone="+1987654321",
        bio="Full Stack Developer",
        password_hash=STATIC_HASH,
        role="user",
        is_active=True,
        is_blocked=False,
    )
    u3 = User(
        name="Charlie Brown",
        email="charlie.brown@example.com",
        phone="+1555555555",
        bio="Musician",
        password_hash=STATIC_HASH,
        role="user",
        is_active=True,
        is_blocked=True,  # Blocked user
    )
    u4 = User(
        name="David Inactive",
        email="david.inactive@example.com",
        password_hash=STATIC_HASH,
        role="user",
        is_active=False,  # Inactive user
        is_blocked=False,
    )
    db_session.add_all([u1, u2, u3, u4])
    db_session.commit()
    for u in [u1, u2, u3, u4]:
        db_session.refresh(u)
    return [admin_user, normal_user, u1, u2, u3, u4]


# =============================================================================
# 1. Access Control Tests: Normal User vs Admin vs Unauthenticated
# =============================================================================
class TestAdminAccessControl:

    def test_unauthenticated_requests_fail(self, client: TestClient, normal_user: User):
        """All admin endpoints must reject unauthenticated requests with HTTP 401."""
        endpoints = [
            ("GET", "/api/admin/users"),
            ("GET", f"/api/admin/users/{normal_user.id}"),
            ("DELETE", f"/api/admin/users/{normal_user.id}"),
            ("PUT", f"/api/admin/users/{normal_user.id}/block"),
            ("PUT", f"/api/admin/users/{normal_user.id}/unblock"),
            ("GET", "/api/admin/statistics"),
        ]

        for method, url in endpoints:
            if method == "GET":
                res = client.get(url)
            elif method == "DELETE":
                res = client.delete(url)
            elif method == "PUT":
                res = client.put(url)
            assert res.status_code == 401, f"{method} {url} should return 401, got {res.status_code}"

    def test_normal_user_requests_fail_with_403(self, client: TestClient, normal_user: User, normal_headers: dict):
        """Endpoints must reject non-admin users with HTTP 403 Forbidden."""
        endpoints = [
            ("GET", "/api/admin/users"),
            ("GET", f"/api/admin/users/{normal_user.id}"),
            ("DELETE", f"/api/admin/users/{normal_user.id}"),
            ("PUT", f"/api/admin/users/{normal_user.id}/block"),
            ("PUT", f"/api/admin/users/{normal_user.id}/unblock"),
            ("GET", "/api/admin/statistics"),
        ]

        for method, url in endpoints:
            if method == "GET":
                res = client.get(url, headers=normal_headers)
            elif method == "DELETE":
                res = client.delete(url, headers=normal_headers)
            elif method == "PUT":
                res = client.put(url, headers=normal_headers)
            assert res.status_code == 403, f"{method} {url} should return 403, got {res.status_code}"
            assert "administrator access required" in res.json()["detail"].lower()

    def test_inactive_admin_fails_with_403(self, client: TestClient, normal_user: User, inactive_admin_headers: dict):
        """Inactive admin should be rejected with HTTP 403."""
        res = client.get("/api/admin/users", headers=inactive_admin_headers)
        assert res.status_code == 403
        assert "inactive" in res.json()["detail"].lower()

    def test_admin_user_can_access_endpoints(self, client: TestClient, normal_user: User, admin_headers: dict):
        """Active admin user can successfully access endpoints."""
        res_users = client.get("/api/admin/users", headers=admin_headers)
        assert res_users.status_code == 200

        res_user = client.get(f"/api/admin/users/{normal_user.id}", headers=admin_headers)
        assert res_user.status_code == 200

        res_stats = client.get("/api/admin/statistics", headers=admin_headers)
        assert res_stats.status_code == 200


# =============================================================================
# 2. GET /api/admin/users: Pagination, Search & Security
# =============================================================================
class TestAdminListUsers:

    def test_list_users_pagination(self, client: TestClient, populated_users, admin_headers):
        # 6 total users populated
        res = client.get("/api/admin/users?page=1&limit=2", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()

        assert data["page"] == 1
        assert data["limit"] == 2
        assert data["total"] == 6
        assert data["total_pages"] == 3
        assert len(data["items"]) == 2
        assert len(data["users"]) == 2

        # Page 2
        res2 = client.get("/api/admin/users?page=2&limit=2", headers=admin_headers)
        assert res2.status_code == 200
        data2 = res2.json()
        assert data2["page"] == 2
        assert len(data2["items"]) == 2
        assert data2["items"][0]["id"] != data["items"][0]["id"]

    def test_list_users_page_size_alias(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users?page=1&page_size=3", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert len(data["items"]) == 3
        assert data["limit"] == 3

    def test_list_users_search_by_name(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users?search=alice", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["total"] == 1
        assert data["items"][0]["name"] == "Alice Walker"

    def test_list_users_search_by_email(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users?search=bob.smith", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["total"] == 1
        assert data["items"][0]["email"] == "bob.smith@example.com"

    def test_list_users_search_case_insensitive(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users?search=ALICE", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["total"] == 1
        assert data["items"][0]["name"] == "Alice Walker"

    def test_list_users_search_no_match(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users?search=nonexistent_query_xyz", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["total"] == 0
        assert len(data["items"]) == 0

    def test_list_users_never_exposes_password_hash(self, client: TestClient, populated_users, admin_headers):
        res = client.get("/api/admin/users", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        for u in data["items"]:
            assert "password_hash" not in u
            assert "password" not in u


# =============================================================================
# 3. GET /api/admin/users/{id}
# =============================================================================
class TestAdminGetUserById:

    def test_get_user_success(self, client: TestClient, normal_user: User, admin_headers: dict):
        res = client.get(f"/api/admin/users/{normal_user.id}", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == normal_user.id
        assert data["email"] == normal_user.email
        assert data["name"] == normal_user.name
        assert data["role"] == "user"
        assert data["is_active"] is True
        assert data["is_blocked"] is False
        assert "password_hash" not in data
        assert "password" not in data

    def test_get_user_not_found(self, client: TestClient, admin_headers: dict):
        res = client.get("/api/admin/users/999999", headers=admin_headers)
        assert res.status_code == 404
        assert "not found" in res.json()["detail"].lower()

    def test_get_user_invalid_id(self, client: TestClient, admin_headers: dict):
        res_zero = client.get("/api/admin/users/0", headers=admin_headers)
        assert res_zero.status_code == 422

        res_neg = client.get("/api/admin/users/-1", headers=admin_headers)
        assert res_neg.status_code == 422

        res_str = client.get("/api/admin/users/abc", headers=admin_headers)
        assert res_str.status_code == 422


# =============================================================================
# 4. DELETE /api/admin/users/{id}
# =============================================================================
class TestAdminDeleteUser:

    def test_delete_user_success(self, client: TestClient, normal_user: User, admin_headers: dict, db_session: Session):
        target_id = normal_user.id
        res = client.delete(f"/api/admin/users/{target_id}", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == target_id
        assert "deleted" in data["message"].lower()

        # Verify user is gone from db
        deleted = db_session.query(User).filter(User.id == target_id).first()
        assert deleted is None

    def test_delete_user_not_found(self, client: TestClient, admin_headers: dict):
        res = client.delete("/api/admin/users/999999", headers=admin_headers)
        assert res.status_code == 404
        assert "not found" in res.json()["detail"].lower()

    def test_delete_user_invalid_id(self, client: TestClient, admin_headers: dict):
        res_zero = client.delete("/api/admin/users/0", headers=admin_headers)
        assert res_zero.status_code == 422

        res_neg = client.delete("/api/admin/users/-5", headers=admin_headers)
        assert res_neg.status_code == 422

    def test_admin_cannot_delete_self(self, client: TestClient, admin_user: User, admin_headers: dict):
        res = client.delete(f"/api/admin/users/{admin_user.id}", headers=admin_headers)
        assert res.status_code == 400
        assert "cannot delete your own admin account" in res.json()["detail"].lower()


# =============================================================================
# 5. PUT /api/admin/users/{id}/block and PUT /api/admin/users/{id}/unblock
# =============================================================================
class TestAdminBlockUnblockUser:

    def test_block_user_success(self, client: TestClient, normal_user: User, admin_headers: dict, db_session: Session):
        res = client.put(f"/api/admin/users/{normal_user.id}/block", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == normal_user.id
        assert data["is_blocked"] is True
        assert "password_hash" not in data

        # Check DB
        db_session.refresh(normal_user)
        assert normal_user.is_blocked is True

    def test_unblock_user_success(self, client: TestClient, normal_user: User, admin_headers: dict, db_session: Session):
        # First block user
        normal_user.is_blocked = True
        db_session.commit()

        res = client.put(f"/api/admin/users/{normal_user.id}/unblock", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == normal_user.id
        assert data["is_blocked"] is False
        assert "password_hash" not in data

        # Check DB
        db_session.refresh(normal_user)
        assert normal_user.is_blocked is False

    def test_block_user_not_found(self, client: TestClient, admin_headers: dict):
        res = client.put("/api/admin/users/999999/block", headers=admin_headers)
        assert res.status_code == 404

    def test_unblock_user_not_found(self, client: TestClient, admin_headers: dict):
        res = client.put("/api/admin/users/999999/unblock", headers=admin_headers)
        assert res.status_code == 404

    def test_block_invalid_id(self, client: TestClient, admin_headers: dict):
        res = client.put("/api/admin/users/0/block", headers=admin_headers)
        assert res.status_code == 422

    def test_unblock_invalid_id(self, client: TestClient, admin_headers: dict):
        res = client.put("/api/admin/users/-1/unblock", headers=admin_headers)
        assert res.status_code == 422

    def test_admin_cannot_block_self(self, client: TestClient, admin_user: User, admin_headers: dict):
        res = client.put(f"/api/admin/users/{admin_user.id}/block", headers=admin_headers)
        assert res.status_code == 400
        assert "cannot block your own admin account" in res.json()["detail"].lower()


# =============================================================================
# 6. GET /api/admin/statistics
# =============================================================================
class TestAdminStatistics:

    def test_statistics_values(self, client: TestClient, populated_users, admin_headers: dict, db_session: Session):
        """
        Verify statistics include:
        - total users
        - active users
        - blocked users
        - total skills
        - total connections
        - pending connection requests
        """
        # Create some skills
        s1 = Skill(name="Rust", category="Programming", is_active=True)
        s2 = Skill(name="Docker", category="DevOps", is_active=True)
        s3 = Skill(name="Figma", category="Design", is_active=False)
        db_session.add_all([s1, s2, s3])
        db_session.commit()

        # Create connection requests
        # populated_users: admin_user(0), normal_user(1), u1(2), u2(3), u3(4, blocked), u4(5, inactive)
        c1 = ConnectionRequest(
            sender_id=populated_users[1].id,
            receiver_id=populated_users[2].id,
            status=ConnectionStatus.ACCEPTED.value,
        )
        c2 = ConnectionRequest(
            sender_id=populated_users[2].id,
            receiver_id=populated_users[3].id,
            status=ConnectionStatus.PENDING.value,
        )
        c3 = ConnectionRequest(
            sender_id=populated_users[1].id,
            receiver_id=populated_users[3].id,
            status=ConnectionStatus.PENDING.value,
        )
        db_session.add_all([c1, c2, c3])
        db_session.commit()

        res = client.get("/api/admin/statistics", headers=admin_headers)
        assert res.status_code == 200
        stats = res.json()

        # Check all required keys exist
        assert "total_users" in stats
        assert "active_users" in stats
        assert "blocked_users" in stats
        assert "total_skills" in stats
        assert "total_connections" in stats
        assert "pending_connection_requests" in stats

        # Verify counts:
        # populated_users has 6 users total:
        # - admin_user (active=True, blocked=False)
        # - normal_user (active=True, blocked=False)
        # - u1 (active=True, blocked=False)
        # - u2 (active=True, blocked=False)
        # - u3 (active=True, blocked=True) -> blocked
        # - u4 (active=False, blocked=False) -> inactive
        assert stats["total_users"] == 6
        assert stats["active_users"] == 4
        assert stats["blocked_users"] == 1

        # Skills: 3 skills created
        assert stats["total_skills"] == 3

        # Connections: 3 connection requests total, 2 pending, 1 accepted
        assert stats["total_connections"] == 3
        assert stats["pending_connection_requests"] == 2
        assert stats["accepted_connections"] == 1

    def test_statistics_dynamic_update_on_block(
        self, client: TestClient, admin_user: User, normal_user: User, admin_headers: dict
    ):
        """When a user is blocked, statistics should reflect the change."""
        res_before = client.get("/api/admin/statistics", headers=admin_headers)
        assert res_before.status_code == 200
        stats_before = res_before.json()
        active_before = stats_before["active_users"]
        blocked_before = stats_before["blocked_users"]

        # Block normal_user
        res_block = client.put(f"/api/admin/users/{normal_user.id}/block", headers=admin_headers)
        assert res_block.status_code == 200

        # Fetch stats again
        res_after = client.get("/api/admin/statistics", headers=admin_headers)
        assert res_after.status_code == 200
        stats_after = res_after.json()

        assert stats_after["active_users"] == active_before - 1
        assert stats_after["blocked_users"] == blocked_before + 1


class TestAdminReportsAPI:
    """Test suite for Admin Reports and Analytics endpoints."""

    REPORT_ENDPOINTS = [
        "/api/admin/reports/popular-skills",
        "/api/admin/reports/learning-skills",
        "/api/admin/reports/user-growth",
        "/api/admin/reports/skills-by-category",
        "/api/admin/reports/summary",
    ]

    def test_reports_require_admin_auth(self, client: TestClient, normal_headers: dict):
        """All report endpoints must require valid admin authentication (401 unauth, 403 non-admin)."""
        for ep in self.REPORT_ENDPOINTS:
            # Unauthenticated -> 401
            res_unauth = client.get(ep)
            assert res_unauth.status_code == 401, f"{ep} allowed unauthenticated access"

            # Normal user -> 403
            res_user = client.get(ep, headers=normal_headers)
            assert res_user.status_code == 403, f"{ep} allowed non-admin access"

    def test_popular_skills_report(
        self,
        client: TestClient,
        db_session: Session,
        admin_headers: dict,
        normal_user: User,
    ):
        """GET /api/admin/reports/popular-skills returns skills sorted by offered/known count."""
        # Create skills
        s1 = Skill(name="Python Advanced", category="Development", is_active=True)
        s2 = Skill(name="Graphic Design UI", category="Design", is_active=True)
        db_session.add_all([s1, s2])
        db_session.commit()

        # Add user skills: 2 users offer s1, 1 offers s2
        us1 = UserSkill(user_id=normal_user.id, skill_id=s1.id, skill_type="offered")
        us2 = UserSkill(user_id=normal_user.id, skill_id=s2.id, skill_type="offered")
        db_session.add_all([us1, us2])
        db_session.commit()

        res = client.get("/api/admin/reports/popular-skills?limit=5", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        assert len(data) >= 2
        for item in data:
            assert "id" in item
            assert "name" in item
            assert "category" in item
            assert "user_count" in item
            assert "percentage" in item

    def test_learning_skills_report(
        self,
        client: TestClient,
        db_session: Session,
        admin_headers: dict,
        normal_user: User,
    ):
        """GET /api/admin/reports/learning-skills returns skills sorted by wanted requests."""
        # Create skill
        s = Skill(name="Rust Systems", category="Development", is_active=True)
        db_session.add(s)
        db_session.commit()

        # Mark wanted
        us = UserSkill(user_id=normal_user.id, skill_id=s.id, skill_type="wanted")
        db_session.add(us)
        db_session.commit()

        res = client.get("/api/admin/reports/learning-skills?limit=10", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        matching = [item for item in data if item["name"] == "Rust Systems"]
        assert len(matching) == 1
        assert matching[0]["request_count"] >= 1
        assert matching[0]["category"] == "Development"

    def test_user_growth_report(
        self,
        client: TestClient,
        admin_headers: dict,
        normal_user: User,
    ):
        """GET /api/admin/reports/user-growth returns registration trajectory."""
        res = client.get("/api/admin/reports/user-growth", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        for point in data:
            assert "date" in point
            assert "new_users" in point
            assert "total_users" in point
            assert point["new_users"] >= 0
            assert point["total_users"] >= 1

        # Test with days param
        res_days = client.get("/api/admin/reports/user-growth?days=30", headers=admin_headers)
        assert res_days.status_code == 200

    def test_skills_by_category_report(
        self,
        client: TestClient,
        db_session: Session,
        admin_headers: dict,
    ):
        """GET /api/admin/reports/skills-by-category returns category distribution."""
        s = Skill(name="Cybersecurity Fundamentals", category="Security", is_active=True)
        db_session.add(s)
        db_session.commit()

        res = client.get("/api/admin/reports/skills-by-category", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        sec_cat = [c for c in data if c["category"] == "Security"]
        assert len(sec_cat) == 1
        assert sec_cat[0]["skill_count"] >= 1

    def test_reports_summary(
        self,
        client: TestClient,
        admin_headers: dict,
    ):
        """GET /api/admin/reports/summary returns comprehensive dashboard counts."""
        res = client.get("/api/admin/reports/summary", headers=admin_headers)
        assert res.status_code == 200
        summary = res.json()
        assert "total_users" in summary
        assert "active_users" in summary
        assert "blocked_users" in summary
        assert "total_skills" in summary
        assert "total_connections" in summary
        assert "pending_connection_requests" in summary
        assert "accepted_connections" in summary
        assert summary["total_users"] >= 1


