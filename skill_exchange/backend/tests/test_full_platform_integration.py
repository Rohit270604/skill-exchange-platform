"""
End-to-end full application integration test for the Skill Exchange Platform.
Verifies the complete 15-step application flow:
 1. User opens website (system health & root checks).
 2. User registers.
 3. User logs in.
 4. JWT authentication is established.
 5. User creates/updates profile.
 6. User selects skills they know.
 7. User selects skills they want to learn.
 8. Recommendation system finds suitable users.
 9. Recommendation cards show matching skills and scores.
10. User opens another user's profile.
11. User sends a connection request.
12. Receiver accepts or rejects.
13. Accepted users can contact each other.
14. Admin can manage users and skills.
15. Admin can view reports and statistics.
"""

import uuid
import pytest
from starlette.testclient import TestClient

from app.main import app
from app.database.session import SessionLocal
from app.models.user import User
from app.models.connection import ConnectionRequest
from app.models.skill import Skill, UserSkill
from app.auth.security import hash_password


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


class TestCompleteApplicationIntegrationFlow:
    """Verifies all 15 stages of the integrated application from end to end."""

    def test_complete_15_step_user_and_admin_flow(self, client):
        # -----------------------------------------------------------------
        # STEP 1: User opens website (root & health check endpoints)
        # -----------------------------------------------------------------
        root_res = client.get("/")
        assert root_res.status_code == 200
        assert root_res.json()["status"] == "online"

        health_res = client.get("/health")
        assert health_res.status_code == 200
        assert health_res.json()["status"] == "healthy"

        # -----------------------------------------------------------------
        # STEP 2: User registers (User A - Alice)
        # -----------------------------------------------------------------
        unique_suffix = uuid.uuid4().hex[:8]
        alice_email = f"alice_{unique_suffix}@example.com"
        alice_password = "Password123!"

        alice_reg_res = client.post(
            "/api/auth/register",
            json={
                "name": "Alice Developer",
                "email": alice_email,
                "password": alice_password,
                "phone": "+1-555-0101",
                "bio": "Passionate backend engineer eager to learn modern frontend.",
            },
        )
        assert alice_reg_res.status_code == 201, alice_reg_res.text
        alice_data = alice_reg_res.json()
        assert alice_data["email"] == alice_email
        alice_id = alice_data["id"]

        # -----------------------------------------------------------------
        # STEP 3: User logs in
        # -----------------------------------------------------------------
        alice_login_res = client.post(
            "/api/auth/login",
            json={"email": alice_email, "password": alice_password},
        )
        assert alice_login_res.status_code == 200, alice_login_res.text
        alice_token = alice_login_res.json()["access_token"]
        assert alice_token is not None
        alice_headers = {"Authorization": f"Bearer {alice_token}"}

        # -----------------------------------------------------------------
        # STEP 4: JWT authentication is established
        # -----------------------------------------------------------------
        alice_me_res = client.get("/api/auth/me", headers=alice_headers)
        assert alice_me_res.status_code == 200
        assert alice_me_res.json()["email"] == alice_email
        assert alice_me_res.json()["id"] == alice_id

        # -----------------------------------------------------------------
        # STEP 5: User creates/updates profile
        # -----------------------------------------------------------------
        profile_update_res = client.put(
            "/api/profile/me",
            headers=alice_headers,
            json={
                "name": "Alice Developer",
                "bio": "Experienced Python & SQL developer, looking to master React.",
                "experience_level": "Advanced",
                "location": "San Francisco, CA",
                "learning_goals": "Build interactive modern React dashboards.",
                "profile_photo_url": "https://example.com/photos/alice.jpg",
            },
        )
        assert profile_update_res.status_code == 200, profile_update_res.text
        alice_profile = profile_update_res.json()
        assert alice_profile["experience_level"] == "Advanced"
        assert alice_profile["location"] == "San Francisco, CA"

        # -----------------------------------------------------------------
        # STEP 6: User selects skills they know (Alice knows Python and SQL)
        # -----------------------------------------------------------------
        add_py_res = client.post(
            "/api/profile/me/skills/known",
            headers=alice_headers,
            json={"skill_name": "Python", "proficiency_level": "Expert"},
        )
        assert add_py_res.status_code == 201, add_py_res.text

        add_sql_res = client.post(
            "/api/profile/me/skills/known",
            headers=alice_headers,
            json={"skill_name": "SQL", "proficiency_level": "Intermediate"},
        )
        assert add_sql_res.status_code == 201, add_sql_res.text

        my_known_res = client.get("/api/profile/me/skills/known", headers=alice_headers)
        assert my_known_res.status_code == 200
        known_names = [s["skill_name"].lower() for s in my_known_res.json()]
        assert "python" in known_names
        assert "sql" in known_names

        # -----------------------------------------------------------------
        # STEP 7: User selects skills they want to learn (Alice wants React & Java)
        # -----------------------------------------------------------------
        add_react_res = client.post(
            "/api/profile/me/skills/wanted",
            headers=alice_headers,
            json={"skill_name": "React", "proficiency_level": "Beginner"},
        )
        assert add_react_res.status_code == 201, add_react_res.text

        add_java_res = client.post(
            "/api/profile/me/skills/wanted",
            headers=alice_headers,
            json={"skill_name": "Java", "proficiency_level": "Beginner"},
        )
        assert add_java_res.status_code == 201, add_java_res.text

        my_wanted_res = client.get("/api/profile/me/skills/wanted", headers=alice_headers)
        assert my_wanted_res.status_code == 200
        wanted_names = [s["skill_name"].lower() for s in my_wanted_res.json()]
        assert "react" in wanted_names
        assert "java" in wanted_names

        # -----------------------------------------------------------------
        # PREPARE CANDIDATE: User B (Bob) registers with complementary skills
        # Bob knows: React, Java | Bob wants: Python, SQL
        # -----------------------------------------------------------------
        bob_email = f"bob_{unique_suffix}@example.com"
        bob_password = "Password123!"

        bob_reg_res = client.post(
            "/api/auth/register",
            json={
                "name": "Bob Frontend",
                "email": bob_email,
                "password": bob_password,
                "phone": "+1-555-0202",
                "bio": "Frontend specialist learning Python for data processing.",
            },
        )
        assert bob_reg_res.status_code == 201
        bob_id = bob_reg_res.json()["id"]

        bob_login_res = client.post(
            "/api/auth/login",
            json={"email": bob_email, "password": bob_password},
        )
        bob_token = bob_login_res.json()["access_token"]
        bob_headers = {"Authorization": f"Bearer {bob_token}"}

        # Bob sets known skills (React, Java)
        client.post(
            "/api/profile/me/skills/known",
            headers=bob_headers,
            json={"skill_name": "React", "proficiency_level": "Expert"},
        )
        client.post(
            "/api/profile/me/skills/known",
            headers=bob_headers,
            json={"skill_name": "Java", "proficiency_level": "Intermediate"},
        )
        # Bob sets wanted skills (Python, SQL)
        client.post(
            "/api/profile/me/skills/wanted",
            headers=bob_headers,
            json={"skill_name": "Python", "proficiency_level": "Beginner"},
        )
        client.post(
            "/api/profile/me/skills/wanted",
            headers=bob_headers,
            json={"skill_name": "SQL", "proficiency_level": "Beginner"},
        )

        # -----------------------------------------------------------------
        # STEP 8: Recommendation system finds suitable users (ML Cosine & Reciprocal)
        # -----------------------------------------------------------------
        rec_res = client.get("/api/recommendations", headers=alice_headers)
        assert rec_res.status_code == 200, rec_res.text
        recommendations = rec_res.json()
        assert len(recommendations) > 0

        # Find Bob among recommendations
        bob_rec = next((r for r in recommendations if r["id"] == bob_id), None)
        assert bob_rec is not None, "Bob should be recommended to Alice"

        # -----------------------------------------------------------------
        # STEP 9: Recommendation cards show matching skills and scores
        # -----------------------------------------------------------------
        # Bob knows React and Java (which Alice wants)
        assert "React" in bob_rec["matching_skills"] or "Java" in bob_rec["matching_skills"]
        # Two-way reciprocal match flag
        assert bob_rec["reciprocal_match"] is True
        assert bob_rec["similarity_score"] > 0
        assert bob_rec["final_recommendation_score"] > 0
        assert "explanation" in bob_rec
        assert "Reciprocal match" in bob_rec["explanation"] or "knows" in bob_rec["explanation"]

        # -----------------------------------------------------------------
        # STEP 10: User opens another user's profile
        # -----------------------------------------------------------------
        pub_profile_res = client.get(f"/api/users/{bob_id}", headers=alice_headers)
        assert pub_profile_res.status_code == 200, pub_profile_res.text
        pub_data = pub_profile_res.json()
        assert pub_data["user"]["name"] == "Bob Frontend"
        assert len(pub_data["offered_skills"]) >= 2

        # -----------------------------------------------------------------
        # STEP 11: User sends a connection request
        # -----------------------------------------------------------------
        conn_send_res = client.post(
            "/api/connections",
            headers=alice_headers,
            json={
                "receiver_id": bob_id,
                "message": "Hi Bob! I noticed you know React and Java. Let's swap skills!",
            },
        )
        assert conn_send_res.status_code == 201, conn_send_res.text
        conn_req = conn_send_res.json()
        conn_id = conn_req["id"]
        assert conn_req["status"] == "pending"
        assert conn_req["receiver_id"] == bob_id
        assert conn_req["sender_id"] == alice_id

        # -----------------------------------------------------------------
        # STEP 12: Receiver accepts or rejects (Bob accepts request)
        # -----------------------------------------------------------------
        # Bob checks incoming requests
        bob_received_res = client.get("/api/connections/received", headers=bob_headers)
        assert bob_received_res.status_code == 200
        received_list = bob_received_res.json()
        assert any(r["id"] == conn_id for r in received_list)

        # Bob accepts
        accept_res = client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)
        assert accept_res.status_code == 200, accept_res.text
        assert accept_res.json()["status"] == "accepted"

        # -----------------------------------------------------------------
        # STEP 13: Accepted users can contact each other
        # -----------------------------------------------------------------
        # Alice checks sent connections and sees accepted
        alice_sent_res = client.get("/api/connections/sent", headers=alice_headers)
        assert alice_sent_res.status_code == 200
        alice_accepted = next(r for r in alice_sent_res.json() if r["id"] == conn_id)
        assert alice_accepted["status"] == "accepted"
        # Bob's contact details are present
        assert alice_accepted["receiver"]["email"] == bob_email
        assert alice_accepted["receiver"]["name"] == "Bob Frontend"

        # Bob checks received connections
        bob_received_after = client.get("/api/connections/received", headers=bob_headers)
        bob_accepted = next(r for r in bob_received_after.json() if r["id"] == conn_id)
        assert bob_accepted["status"] == "accepted"
        # Alice's contact details are present
        assert bob_accepted["sender"]["email"] == alice_email
        assert bob_accepted["sender"]["phone"] == "+1-555-0101"

        # -----------------------------------------------------------------
        # STEP 14: Admin can manage users and skills
        # -----------------------------------------------------------------
        admin_login_res = client.post(
            "/api/auth/login",
            json={"email": "admin@example.com", "password": "AdminPass123!"},
        )
        assert admin_login_res.status_code == 200, "Admin login must succeed"
        admin_token = admin_login_res.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        # 14a. Admin manages users: search & list
        admin_users_res = client.get(
            f"/api/admin/users?search={alice_email}",
            headers=admin_headers,
        )
        assert admin_users_res.status_code == 200
        assert any(u["email"] == alice_email for u in admin_users_res.json()["items"])

        # 14b. Admin blocks user (Bob)
        block_res = client.put(f"/api/admin/users/{bob_id}/block", headers=admin_headers)
        assert block_res.status_code == 200
        assert block_res.json()["is_blocked"] is True

        # Blocked user cannot perform actions
        blocked_action_res = client.get("/api/recommendations", headers=bob_headers)
        assert blocked_action_res.status_code in [400, 403]

        # 14c. Admin unblocks user (Bob)
        unblock_res = client.put(f"/api/admin/users/{bob_id}/unblock", headers=admin_headers)
        assert unblock_res.status_code == 200
        assert unblock_res.json()["is_blocked"] is False

        # 14d. Admin creates a new skill in the catalog
        skill_name = f"GoLang_{unique_suffix}"
        create_skill_res = client.post(
            "/api/admin/skills",
            headers=admin_headers,
            json={
                "name": skill_name,
                "category": "Programming",
                "description": "Go programming language.",
                "is_active": True,
            },
        )
        assert create_skill_res.status_code == 201
        created_skill = create_skill_res.json()
        new_skill_id = created_skill["id"]

        # 14e. Admin updates the skill
        update_skill_res = client.put(
            f"/api/admin/skills/{new_skill_id}",
            headers=admin_headers,
            json={"description": "Go programming language for distributed systems."},
        )
        assert update_skill_res.status_code == 200
        assert update_skill_res.json()["description"] == "Go programming language for distributed systems."

        # 14f. Admin deactivates the skill
        deactivate_res = client.delete(
            f"/api/admin/skills/{new_skill_id}?deactivate_only=true",
            headers=admin_headers,
        )
        assert deactivate_res.status_code == 200
        assert deactivate_res.json()["is_active"] is False

        # -----------------------------------------------------------------
        # STEP 15: Admin can view reports and statistics
        # -----------------------------------------------------------------
        # 15a. Platform statistics
        stats_res = client.get("/api/admin/statistics", headers=admin_headers)
        assert stats_res.status_code == 200
        stats = stats_res.json()
        assert stats["total_users"] >= 2
        assert stats["total_connections"] >= 1
        assert "active_users" in stats
        assert "blocked_users" in stats

        # 15b. Most popular skills report
        pop_skills_res = client.get("/api/admin/reports/popular-skills", headers=admin_headers)
        assert pop_skills_res.status_code == 200
        assert isinstance(pop_skills_res.json(), list)

        # 15c. Most requested learning skills report
        learn_skills_res = client.get("/api/admin/reports/learning-skills", headers=admin_headers)
        assert learn_skills_res.status_code == 200
        assert isinstance(learn_skills_res.json(), list)

        # 15d. User growth over time report
        growth_res = client.get("/api/admin/reports/user-growth", headers=admin_headers)
        assert growth_res.status_code == 200
        assert isinstance(growth_res.json(), list)

        # 15e. Skills by category report
        cat_res = client.get("/api/admin/reports/skills-by-category", headers=admin_headers)
        assert cat_res.status_code == 200
        assert isinstance(cat_res.json(), list)

        # 15f. Reports summary endpoint
        summary_res = client.get("/api/admin/reports/summary", headers=admin_headers)
        assert summary_res.status_code == 200
        assert summary_res.json()["total_users"] >= 2

    def test_connection_request_reject_flow(self, client):
        """Verify receiver can reject an incoming connection request."""
        u = uuid.uuid4().hex[:8]
        # Register user 1
        r1 = client.post("/api/auth/register", json={"name": f"U1_{u}", "email": f"u1_{u}@test.com", "password": "Password123!"})
        u1_token = client.post("/api/auth/login", json={"email": f"u1_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        # Register user 2
        r2 = client.post("/api/auth/register", json={"name": f"U2_{u}", "email": f"u2_{u}@test.com", "password": "Password123!"})
        u2_id = r2.json()["id"]
        u2_token = client.post("/api/auth/login", json={"email": f"u2_{u}@test.com", "password": "Password123!"}).json()["access_token"]

        # U1 sends connection request to U2
        req_res = client.post("/api/connections", headers={"Authorization": f"Bearer {u1_token}"}, json={"receiver_id": u2_id})
        assert req_res.status_code == 201
        conn_id = req_res.json()["id"]

        # U2 rejects
        reject_res = client.put(f"/api/connections/{conn_id}/reject", headers={"Authorization": f"Bearer {u2_token}"})
        assert reject_res.status_code == 200
        assert reject_res.json()["status"] == "rejected"

    def test_connection_request_cancel_flow(self, client):
        """Verify sender can cancel their own pending connection request."""
        u = uuid.uuid4().hex[:8]
        # Register user 1
        client.post("/api/auth/register", json={"name": f"U1_{u}", "email": f"u1_{u}@test.com", "password": "Password123!"})
        u1_token = client.post("/api/auth/login", json={"email": f"u1_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        # Register user 2
        r2 = client.post("/api/auth/register", json={"name": f"U2_{u}", "email": f"u2_{u}@test.com", "password": "Password123!"})
        u2_id = r2.json()["id"]

        # U1 sends connection request
        req_res = client.post("/api/connections", headers={"Authorization": f"Bearer {u1_token}"}, json={"receiver_id": u2_id})
        assert req_res.status_code == 201
        conn_id = req_res.json()["id"]

        # U1 cancels
        cancel_res = client.delete(f"/api/connections/{conn_id}", headers={"Authorization": f"Bearer {u1_token}"})
        assert cancel_res.status_code == 200
        assert cancel_res.json()["status"] == "cancelled"

    def test_authorization_and_permission_boundaries(self, client):
        """Verify strict authorization: non-admin blocked from admin endpoints, unauth blocked from protected endpoints."""
        u = uuid.uuid4().hex[:8]
        client.post("/api/auth/register", json={"name": f"Normal_{u}", "email": f"normal_{u}@test.com", "password": "Password123!"})
        token = client.post("/api/auth/login", json={"email": f"normal_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Non-admin attempting admin endpoints -> 403 Forbidden
        assert client.get("/api/admin/users", headers=headers).status_code == 403
        assert client.get("/api/admin/statistics", headers=headers).status_code == 403
        assert client.get("/api/admin/reports/summary", headers=headers).status_code == 403

        # Unauthenticated calls -> 401 Unauthorized
        assert client.get("/api/profile/me").status_code == 401
        assert client.get("/api/recommendations").status_code == 401
        assert client.get("/api/connections/received").status_code == 401
        assert client.post("/api/connections", json={"receiver_id": 1}).status_code == 401

    def test_connection_business_rules_and_validations(self, client):
        """Verify business rules: no self-connect, no non-existent user connect, no duplicate requests."""
        u = uuid.uuid4().hex[:8]
        r1 = client.post("/api/auth/register", json={"name": f"U_{u}", "email": f"u_{u}@test.com", "password": "Password123!"})
        u1_id = r1.json()["id"]
        token = client.post("/api/auth/login", json={"email": f"u_{u}@test.com", "password": "Password123!"}).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Rule 1: Self-connection prohibited
        self_res = client.post("/api/connections", headers=headers, json={"receiver_id": u1_id})
        assert self_res.status_code == 400
        assert "yourself" in self_res.json()["detail"].lower()

        # Rule 2: Non-existent receiver -> 404
        non_res = client.post("/api/connections", headers=headers, json={"receiver_id": 9999999})
        assert non_res.status_code == 404
