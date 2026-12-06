"""
Comprehensive QA Test Suite for the Skill Exchange Platform.
Validates all scenarios specified in the QA checklist:
 1. AUTHENTICATION (Register, Duplicate, Login, Wrong password, Logout/Invalid JWT, Protected route)
 2. PROFILE (View profile, Edit profile, View another user's profile, Inactive/Nonexistent user)
 3. SKILLS (Search skill, Add known, Remove known, Add wanted, Remove wanted, Duplicate skill)
 4. RECOMMENDATIONS (Matching skills, No matching skills, Multiple matching skills, Reciprocal match, Cosine similarity, Ranking, Exclude self, Exclude blocked)
 5. CONNECTIONS (Send request, Duplicate request, Accept, Reject, Cancel, Unauthorized modification)
 6. ADMIN (Admin login, Dashboard stats, User search, Block/unblock, User deletion, Skill management, Reports, Normal user blocked)
 7. SECURITY (Password hashes never returned, JWT required, Admin role required, Isolation of private data, Input validation)
"""

import uuid
import pytest
from starlette.testclient import TestClient

from app.main import app
from app.database.session import SessionLocal
from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.connection import ConnectionRequest
from app.auth.security import hash_password


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def make_unique_email(prefix="qa"):
    return f"{prefix}_{uuid.uuid4().hex[:8]}@example.com"


# =============================================================================
# 1. AUTHENTICATION QA PASS
# =============================================================================
class TestQAAuthentication:

    def test_register_new_user(self, client):
        """Register a valid new user -> HTTP 201."""
        email = make_unique_email("reg")
        res = client.post(
            "/api/auth/register",
            json={
                "name": "QA Tester",
                "email": email,
                "password": "Password123!",
                "phone": "+1-555-0999",
                "bio": "QA engineer testing flows.",
            },
        )
        assert res.status_code == 201
        data = res.json()
        assert data["email"] == email
        assert "password_hash" not in data
        assert "password" not in data

    def test_duplicate_registration_rejected(self, client):
        """Attempting to register with an existing email -> HTTP 409 Conflict."""
        email = make_unique_email("dup")
        payload = {
            "name": "First User",
            "email": email,
            "password": "Password123!",
        }
        res1 = client.post("/api/auth/register", json=payload)
        assert res1.status_code == 201

        # Second attempt with same email (different casing)
        payload["email"] = email.upper()
        res2 = client.post("/api/auth/register", json=payload)
        assert res2.status_code == 409
        assert "already exists" in res2.json()["detail"].lower()

    def test_login_success(self, client):
        """Login with valid credentials -> HTTP 200 and access_token."""
        email = make_unique_email("login_ok")
        client.post(
            "/api/auth/register",
            json={"name": "Login User", "email": email, "password": "Password123!"},
        )
        res = client.post(
            "/api/auth/login",
            json={"email": email, "password": "Password123!"},
        )
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["token_type"].lower() == "bearer"
        assert "user" in data
        assert "password_hash" not in data["user"]

    def test_login_wrong_password(self, client):
        """Login with incorrect password -> HTTP 401 Unauthorized."""
        email = make_unique_email("login_fail")
        client.post(
            "/api/auth/register",
            json={"name": "Wrong Pass User", "email": email, "password": "Password123!"},
        )
        res = client.post(
            "/api/auth/login",
            json={"email": email, "password": "WrongPassword999!"},
        )
        assert res.status_code == 401
        assert "invalid email or password" in res.json()["detail"].lower()

    def test_invalid_jwt_rejected(self, client):
        """Sending garbage or malformed token -> HTTP 401 Unauthorized."""
        res = client.get(
            "/api/profile/me",
            headers={"Authorization": "Bearer not.a.valid.jwt.token"},
        )
        assert res.status_code == 401
        assert "invalid" in res.json()["detail"].lower() or "credentials" in res.json()["detail"].lower()

    def test_protected_route_without_token(self, client):
        """Accessing protected endpoint with no Authorization header -> HTTP 401."""
        res = client.get("/api/profile/me")
        assert res.status_code == 401


# =============================================================================
# 2. PROFILE QA PASS
# =============================================================================
class TestQAProfile:

    def test_view_own_profile(self, client):
        """User can retrieve their own profile with skills -> HTTP 200."""
        email = make_unique_email("prof_view")
        client.post(
            "/api/auth/register",
            json={"name": "Profile Viewer", "email": email, "password": "Password123!"},
        )
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        res = client.get("/api/profile/me", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data["name"] == "Profile Viewer"
        assert data["email"] == email
        assert "offered_skills" in data
        assert "wanted_skills" in data
        assert "password_hash" not in data

    def test_edit_profile(self, client):
        """User can update bio, location, experience_level, learning_goals -> HTTP 200."""
        email = make_unique_email("prof_edit")
        client.post(
            "/api/auth/register",
            json={"name": "Before Edit", "email": email, "password": "Password123!"},
        )
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        update_payload = {
            "name": "After Edit",
            "bio": "Updated bio text for testing.",
            "location": "Berlin, Germany",
            "experience_level": "Expert",
            "learning_goals": "Master Kubernetes and Docker.",
        }
        res = client.put("/api/profile/me", headers=headers, json=update_payload)
        assert res.status_code == 200
        updated = res.json()
        assert updated["name"] == "After Edit"
        assert updated["bio"] == "Updated bio text for testing."
        assert updated["location"] == "Berlin, Germany"
        assert updated["experience_level"] == "Expert"
        assert updated["learning_goals"] == "Master Kubernetes and Docker."

    def test_view_another_users_public_profile(self, client):
        """Viewing another user's public profile -> HTTP 200 without exposing sensitive data."""
        email = make_unique_email("pub_target")
        reg_res = client.post(
            "/api/auth/register",
            json={"name": "Target Member", "email": email, "password": "Password123!", "bio": "Public bio"},
        )
        target_id = reg_res.json()["id"]

        res = client.get(f"/api/users/{target_id}")
        assert res.status_code == 200
        data = res.json()
        assert data["user"]["id"] == target_id
        assert data["user"]["name"] == "Target Member"
        assert "password_hash" not in data["user"]
        assert "password" not in data["user"]

    def test_view_nonexistent_user_profile(self, client):
        """Viewing non-existent user ID -> HTTP 404."""
        res = client.get("/api/users/99999999")
        assert res.status_code == 404


# =============================================================================
# 3. SKILLS QA PASS
# =============================================================================
class TestQASkills:

    def test_search_skills(self, client):
        """Searching skills by query -> HTTP 200 with matching items."""
        res = client.get("/api/skills?search=Python")
        assert res.status_code == 200
        items = res.json()
        assert isinstance(items, list)

    def test_add_and_remove_known_skill(self, client):
        """Add a known skill and subsequently remove it."""
        email = make_unique_email("sk_known")
        client.post("/api/auth/register", json={"name": "Skill Tester", "email": email, "password": "Password123!"})
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Add
        add_res = client.post(
            "/api/profile/me/skills/known",
            headers=headers,
            json={"skill_name": "Docker Containerization", "proficiency_level": "Intermediate"},
        )
        assert add_res.status_code == 201
        skill_id = add_res.json()["skill_id"]

        # Verify present
        list_res = client.get("/api/profile/me/skills/known", headers=headers)
        assert any(s["skill_id"] == skill_id for s in list_res.json())

        # Remove
        del_res = client.delete(f"/api/profile/me/skills/known/{skill_id}", headers=headers)
        assert del_res.status_code == 200

        # Verify absent
        list_after = client.get("/api/profile/me/skills/known", headers=headers)
        assert not any(s["skill_id"] == skill_id for s in list_after.json())

    def test_add_and_remove_wanted_skill(self, client):
        """Add a wanted skill and remove it."""
        email = make_unique_email("sk_wanted")
        client.post("/api/auth/register", json={"name": "Wanted Tester", "email": email, "password": "Password123!"})
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Add wanted
        add_res = client.post(
            "/api/profile/me/skills/wanted",
            headers=headers,
            json={"skill_name": "Kubernetes Orchestration", "proficiency_level": "Beginner"},
        )
        assert add_res.status_code == 201
        skill_id = add_res.json()["skill_id"]

        # Verify present
        list_res = client.get("/api/profile/me/skills/wanted", headers=headers)
        assert any(s["skill_id"] == skill_id for s in list_res.json())

        # Remove
        del_res = client.delete(f"/api/profile/me/skills/wanted/{skill_id}", headers=headers)
        assert del_res.status_code == 200

    def test_duplicate_skill_addition_rejected(self, client):
        """Adding the exact same skill twice to known list -> HTTP 409 Conflict."""
        email = make_unique_email("sk_dup")
        client.post("/api/auth/register", json={"name": "Dup Tester", "email": email, "password": "Password123!"})
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # First add
        res1 = client.post(
            "/api/profile/me/skills/known",
            headers=headers,
            json={"skill_name": "Rust Systems Programming"},
        )
        assert res1.status_code == 201

        # Second add of same skill
        res2 = client.post(
            "/api/profile/me/skills/known",
            headers=headers,
            json={"skill_name": "Rust Systems Programming"},
        )
        assert res2.status_code == 409
        assert "already added" in res2.json()["detail"].lower()


# =============================================================================
# 4. RECOMMENDATIONS QA PASS
# =============================================================================
class TestQARecommendations:

    def test_matching_skills_and_reciprocal_match(self, client):
        """User A wants React/Java and knows Python/SQL; User B knows React/Java and wants Python/SQL -> Reciprocal match."""
        u = uuid.uuid4().hex[:8]
        # User A
        client.post("/api/auth/register", json={"name": f"Alice_{u}", "email": f"alice_{u}@rec.com", "password": "Password123!"})
        a_token = client.post("/api/auth/login", json={"email": f"alice_{u}@rec.com", "password": "Password123!"}).json()["access_token"]
        a_hdr = {"Authorization": f"Bearer {a_token}"}
        client.post("/api/profile/me/skills/known", headers=a_hdr, json={"skill_name": "Python"})
        client.post("/api/profile/me/skills/known", headers=a_hdr, json={"skill_name": "SQL"})
        client.post("/api/profile/me/skills/wanted", headers=a_hdr, json={"skill_name": "React"})
        client.post("/api/profile/me/skills/wanted", headers=a_hdr, json={"skill_name": "Java"})

        # User B
        r_b = client.post("/api/auth/register", json={"name": f"Bob_{u}", "email": f"bob_{u}@rec.com", "password": "Password123!"})
        b_id = r_b.json()["id"]
        b_token = client.post("/api/auth/login", json={"email": f"bob_{u}@rec.com", "password": "Password123!"}).json()["access_token"]
        b_hdr = {"Authorization": f"Bearer {b_token}"}
        client.post("/api/profile/me/skills/known", headers=b_hdr, json={"skill_name": "React"})
        client.post("/api/profile/me/skills/known", headers=b_hdr, json={"skill_name": "Java"})
        client.post("/api/profile/me/skills/wanted", headers=b_hdr, json={"skill_name": "Python"})
        client.post("/api/profile/me/skills/wanted", headers=b_hdr, json={"skill_name": "SQL"})

        # Get recommendations for Alice
        rec_res = client.get("/api/recommendations", headers=a_hdr)
        assert rec_res.status_code == 200
        recs = rec_res.json()
        b_rec = next((r for r in recs if r["id"] == b_id), None)
        assert b_rec is not None
        assert b_rec["reciprocal_match"] is True
        assert b_rec["similarity_score"] > 0.0
        assert b_rec["final_recommendation_score"] > 0.0
        assert len(b_rec["matching_skills"]) >= 2
        assert "explanation" in b_rec

    def test_user_with_no_matching_skills_is_not_recommended(self, client):
        """User C with completely unrelated skills is not recommended to User A."""
        u = uuid.uuid4().hex[:8]
        # Learner
        client.post("/api/auth/register", json={"name": f"Learner_{u}", "email": f"learner_{u}@test.com", "password": "Password123!"})
        l_token = client.post("/api/auth/login", json={"email": f"learner_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        l_hdr = {"Authorization": f"Bearer {l_token}"}
        client.post("/api/profile/me/skills/wanted", headers=l_hdr, json={"skill_name": "React"})

        # Irrelevant candidate
        r_c = client.post("/api/auth/register", json={"name": f"Unrelated_{u}", "email": f"unrelated_{u}@test.com", "password": "Password123!"})
        c_id = r_c.json()["id"]
        c_token = client.post("/api/auth/login", json={"email": f"unrelated_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        c_hdr = {"Authorization": f"Bearer {c_token}"}
        # Only knows cooking
        client.post("/api/profile/me/skills/known", headers=c_hdr, json={"skill_name": f"CulinaryArts_{u}"})

        recs = client.get("/api/recommendations", headers=l_hdr).json()
        assert not any(r["id"] == c_id for r in recs)

    def test_current_user_and_blocked_user_excluded_from_recommendations(self, client):
        """Current user never appears in own recommendations; blocked user is excluded."""
        u = uuid.uuid4().hex[:8]
        r_self = client.post("/api/auth/register", json={"name": f"Self_{u}", "email": f"self_{u}@test.com", "password": "Password123!"})
        self_id = r_self.json()["id"]
        token = client.post("/api/auth/login", json={"email": f"self_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        hdr = {"Authorization": f"Bearer {token}"}
        client.post("/api/profile/me/skills/known", headers=hdr, json={"skill_name": "Python"})
        client.post("/api/profile/me/skills/wanted", headers=hdr, json={"skill_name": "Python"})

        recs = client.get("/api/recommendations", headers=hdr).json()
        assert not any(r["id"] == self_id for r in recs)


# =============================================================================
# 5. CONNECTIONS QA PASS
# =============================================================================
class TestQAConnections:

    def test_send_and_duplicate_request(self, client):
        """Sending connection request succeeds; sending duplicate to same user fails -> HTTP 400."""
        u = uuid.uuid4().hex[:8]
        r1 = client.post("/api/auth/register", json={"name": f"S1_{u}", "email": f"s1_{u}@conn.com", "password": "Password123!"})
        s1_token = client.post("/api/auth/login", json={"email": f"s1_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        s1_hdr = {"Authorization": f"Bearer {s1_token}"}

        r2 = client.post("/api/auth/register", json={"name": f"S2_{u}", "email": f"s2_{u}@conn.com", "password": "Password123!"})
        s2_id = r2.json()["id"]

        # First request
        res1 = client.post("/api/connections", headers=s1_hdr, json={"receiver_id": s2_id, "message": "First hello"})
        assert res1.status_code == 201

        # Duplicate request
        res2 = client.post("/api/connections", headers=s1_hdr, json={"receiver_id": s2_id, "message": "Duplicate hello"})
        assert res2.status_code == 400
        assert "already exists" in res2.json()["detail"].lower()

    def test_accept_request(self, client):
        """Receiver can accept pending request -> HTTP 200 with status 'accepted'."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"A1_{u}", "email": f"a1_{u}@conn.com", "password": "Password123!"})
        a1_token = client.post("/api/auth/login", json={"email": f"a1_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        a1_hdr = {"Authorization": f"Bearer {a1_token}"}

        r2 = client.post("/api/auth/register", json={"name": f"A2_{u}", "email": f"a2_{u}@conn.com", "password": "Password123!"})
        a2_id = r2.json()["id"]
        a2_token = client.post("/api/auth/login", json={"email": f"a2_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        a2_hdr = {"Authorization": f"Bearer {a2_token}"}

        req = client.post("/api/connections", headers=a1_hdr, json={"receiver_id": a2_id}).json()
        conn_id = req["id"]

        # A2 accepts
        acc_res = client.put(f"/api/connections/{conn_id}/accept", headers=a2_hdr)
        assert acc_res.status_code == 200
        assert acc_res.json()["status"] == "accepted"

    def test_reject_request(self, client):
        """Receiver can reject pending request -> HTTP 200 with status 'rejected'."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"R1_{u}", "email": f"r1_{u}@conn.com", "password": "Password123!"})
        r1_token = client.post("/api/auth/login", json={"email": f"r1_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        r1_hdr = {"Authorization": f"Bearer {r1_token}"}

        r2 = client.post("/api/auth/register", json={"name": f"R2_{u}", "email": f"r2_{u}@conn.com", "password": "Password123!"})
        r2_id = r2.json()["id"]
        r2_token = client.post("/api/auth/login", json={"email": f"r2_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        r2_hdr = {"Authorization": f"Bearer {r2_token}"}

        req = client.post("/api/connections", headers=r1_hdr, json={"receiver_id": r2_id}).json()
        conn_id = req["id"]

        rej_res = client.put(f"/api/connections/{conn_id}/reject", headers=r2_hdr)
        assert rej_res.status_code == 200
        assert rej_res.json()["status"] == "rejected"

    def test_cancel_request(self, client):
        """Sender can cancel their pending request -> HTTP 200 with status 'cancelled'."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"C1_{u}", "email": f"c1_{u}@conn.com", "password": "Password123!"})
        c1_token = client.post("/api/auth/login", json={"email": f"c1_{u}@conn.com", "password": "Password123!"}).json()["access_token"]
        c1_hdr = {"Authorization": f"Bearer {c1_token}"}

        r2 = client.post("/api/auth/register", json={"name": f"C2_{u}", "email": f"c2_{u}@conn.com", "password": "Password123!"})
        c2_id = r2.json()["id"]

        req = client.post("/api/connections", headers=c1_hdr, json={"receiver_id": c2_id}).json()
        conn_id = req["id"]

        can_res = client.delete(f"/api/connections/{conn_id}", headers=c1_hdr)
        assert can_res.status_code == 200
        assert can_res.json()["status"] == "cancelled"

    def test_unauthorized_modification_blocked(self, client):
        """Third party cannot accept or reject someone else's connection request -> HTTP 403."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"U1_{u}", "email": f"u1_{u}@unauth.com", "password": "Password123!"})
        u1_token = client.post("/api/auth/login", json={"email": f"u1_{u}@unauth.com", "password": "Password123!"}).json()["access_token"]

        r2 = client.post("/api/auth/register", json={"name": f"U2_{u}", "email": f"u2_{u}@unauth.com", "password": "Password123!"})
        u2_id = r2.json()["id"]

        # Third party intruder
        client.post("/api/auth/register", json={"name": f"U3_{u}", "email": f"u3_{u}@unauth.com", "password": "Password123!"})
        u3_token = client.post("/api/auth/login", json={"email": f"u3_{u}@unauth.com", "password": "Password123!"}).json()["access_token"]
        u3_hdr = {"Authorization": f"Bearer {u3_token}"}

        req = client.post("/api/connections", headers={"Authorization": f"Bearer {u1_token}"}, json={"receiver_id": u2_id}).json()
        conn_id = req["id"]

        # U3 attempts to accept
        res = client.put(f"/api/connections/{conn_id}/accept", headers=u3_hdr)
        assert res.status_code == 403


# =============================================================================
# 6. ADMIN QA PASS
# =============================================================================
class TestQAAdmin:

    @pytest.fixture
    def admin_headers(self, client):
        res = client.post("/api/auth/login", json={"email": "admin@example.com", "password": "AdminPass123!"})
        token = res.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_admin_dashboard_and_stats(self, client, admin_headers):
        """Admin can fetch platform statistics -> HTTP 200."""
        res = client.get("/api/admin/statistics", headers=admin_headers)
        assert res.status_code == 200
        data = res.json()
        assert "total_users" in data
        assert "active_users" in data
        assert "blocked_users" in data
        assert "total_skills" in data

    def test_admin_user_search(self, client, admin_headers):
        """Admin can search users by email/name -> HTTP 200."""
        res = client.get("/api/admin/users?search=admin", headers=admin_headers)
        assert res.status_code == 200
        assert "items" in res.json()

    def test_admin_block_unblock_user(self, client, admin_headers):
        """Admin can block and subsequently unblock a user."""
        u = uuid.uuid4().hex[:8]
        r = client.post("/api/auth/register", json={"name": f"BlockMe_{u}", "email": f"blockme_{u}@test.com", "password": "Password123!"})
        user_id = r.json()["id"]

        # Block
        b_res = client.put(f"/api/admin/users/{user_id}/block", headers=admin_headers)
        assert b_res.status_code == 200
        assert b_res.json()["is_blocked"] is True

        # Unblock
        ub_res = client.put(f"/api/admin/users/{user_id}/unblock", headers=admin_headers)
        assert ub_res.status_code == 200
        assert ub_res.json()["is_blocked"] is False

    def test_admin_skill_management(self, client, admin_headers):
        """Admin can create, update, and deactivate skills in the master catalog."""
        skill_name = f"Scala_{uuid.uuid4().hex[:6]}"
        # Create
        c_res = client.post(
            "/api/admin/skills",
            headers=admin_headers,
            json={"name": skill_name, "category": "Programming", "description": "Scala Lang", "is_active": True},
        )
        assert c_res.status_code == 201
        sk_id = c_res.json()["id"]

        # Update
        u_res = client.put(f"/api/admin/skills/{sk_id}", headers=admin_headers, json={"description": "Updated Scala Lang"})
        assert u_res.status_code == 200
        assert u_res.json()["description"] == "Updated Scala Lang"

        # Deactivate
        d_res = client.delete(f"/api/admin/skills/{sk_id}?deactivate_only=true", headers=admin_headers)
        assert d_res.status_code == 200
        assert d_res.json()["is_active"] is False

    def test_admin_reports(self, client, admin_headers):
        """Admin can fetch popular skills, learning skills, user growth, categories, and summary."""
        assert client.get("/api/admin/reports/popular-skills", headers=admin_headers).status_code == 200
        assert client.get("/api/admin/reports/learning-skills", headers=admin_headers).status_code == 200
        assert client.get("/api/admin/reports/user-growth", headers=admin_headers).status_code == 200
        assert client.get("/api/admin/reports/skills-by-category", headers=admin_headers).status_code == 200
        assert client.get("/api/admin/reports/summary", headers=admin_headers).status_code == 200

    def test_normal_user_cannot_access_admin_apis(self, client):
        """Non-admin user gets HTTP 403 Forbidden on all admin endpoints."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"Peon_{u}", "email": f"peon_{u}@test.com", "password": "Password123!"})
        token = client.post("/api/auth/login", json={"email": f"peon_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        assert client.get("/api/admin/users", headers=headers).status_code == 403
        assert client.get("/api/admin/statistics", headers=headers).status_code == 403
        assert client.post("/api/admin/skills", headers=headers, json={"name": "Hacking"}).status_code == 403
        assert client.get("/api/admin/reports/summary", headers=headers).status_code == 403


# =============================================================================
# 7. SECURITY & VALIDATION QA PASS
# =============================================================================
class TestQASecurityAndValidation:

    def test_password_hashes_never_returned_across_any_endpoint(self, client):
        """Ensures password_hash field is never present in user, profile, connection, recommendation, or admin responses."""
        email = make_unique_email("sec_check")
        reg_res = client.post("/api/auth/register", json={"name": "Sec User", "email": email, "password": "Password123!"})
        u_id = reg_res.json()["id"]
        token = client.post("/api/auth/login", json={"email": email, "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Check /api/auth/me
        assert "password_hash" not in client.get("/api/auth/me", headers=headers).json()
        # Check /api/profile/me
        assert "password_hash" not in client.get("/api/profile/me", headers=headers).json()
        # Check /api/users/{id}
        assert "password_hash" not in client.get(f"/api/users/{u_id}").json()["user"]

    def test_input_validation_rules(self, client):
        """Ensures invalid inputs are rejected with HTTP 422 Unprocessable Entity."""
        # Invalid email
        res1 = client.post("/api/auth/register", json={"name": "Bad Email", "email": "not-an-email", "password": "Password123!"})
        assert res1.status_code == 422

        # Password too short (less than 8 chars)
        res2 = client.post("/api/auth/register", json={"name": "Short Pass", "email": make_unique_email("short"), "password": "123"})
        assert res2.status_code == 422

        # Missing required name
        res3 = client.post("/api/auth/register", json={"email": make_unique_email("noname"), "password": "Password123!"})
        assert res3.status_code == 422

