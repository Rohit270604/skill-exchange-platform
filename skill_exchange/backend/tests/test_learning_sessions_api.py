import uuid
from datetime import datetime, timezone, timedelta
import pytest
from starlette.testclient import TestClient

from app.main import app
from app.models.connection import ConnectionRequest, ConnectionStatus
from app.models.learning_session import LearningSession, LearningSessionStatus
from app.models.user import User


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def make_user(client, name="User"):
    u = uuid.uuid4().hex[:8]
    email = f"{name.lower()}_{u}@example.com"
    password = "Password123!"
    reg_res = client.post(
        "/api/auth/register",
        json={"name": f"{name} {u}", "email": email, "password": password},
    )
    assert reg_res.status_code == 201
    user_id = reg_res.json()["id"]

    login_res = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    return {"id": user_id, "name": f"{name} {u}", "email": email, "headers": headers}


class TestLearningSessionsAPI:

    def test_cannot_schedule_without_accepted_connection(self, client):
        """Rule 1: Users without an accepted connection cannot schedule sessions."""
        user_a = make_user(client, "Alice")
        user_b = make_user(client, "Bob")

        # 1a. No connection exists at all
        res_no_conn = client.post(
            "/api/learning-sessions",
            headers=user_a["headers"],
            json={
                "partner_id": user_b["id"],
                "title": "Learn React",
                "skill_name": "React",
            },
        )
        assert res_no_conn.status_code == 404

        # 1b. Connection is only PENDING
        conn_res = client.post(
            "/api/connections",
            headers=user_a["headers"],
            json={"receiver_id": user_b["id"], "message": "Hi let's connect"},
        )
        assert conn_res.status_code == 201
        conn_id = conn_res.json()["id"]

        res_pending_conn = client.post(
            "/api/learning-sessions",
            headers=user_a["headers"],
            json={
                "connection_id": conn_id,
                "title": "Learn React",
                "skill_name": "React",
            },
        )
        assert res_pending_conn.status_code == 400
        assert "accepted connection" in res_pending_conn.json()["detail"].lower()

    def test_cannot_schedule_on_unrelated_connection(self, client):
        """Rule 2: A third-party cannot schedule a session using someone else's connection."""
        user_a = make_user(client, "UserA")
        user_b = make_user(client, "UserB")
        user_c = make_user(client, "Intruder")

        # A & B connect and accept
        conn = client.post(
            "/api/connections",
            headers=user_a["headers"],
            json={"receiver_id": user_b["id"]},
        ).json()
        client.put(f"/api/connections/{conn['id']}/accept", headers=user_b["headers"])

        # C tries to create session on A-B connection
        res = client.post(
            "/api/learning-sessions",
            headers=user_c["headers"],
            json={
                "connection_id": conn["id"],
                "title": "Hacked Session",
                "skill_name": "Python",
            },
        )
        assert res.status_code == 403

    def test_full_learning_session_lifecycle(self, client):
        """Test complete flow: schedule -> accept -> join -> live -> complete."""
        teacher = make_user(client, "Teacher")
        learner = make_user(client, "Learner")

        # Step 1: Connect and accept
        conn = client.post(
            "/api/connections",
            headers=teacher["headers"],
            json={"receiver_id": learner["id"]},
        ).json()
        client.put(f"/api/connections/{conn['id']}/accept", headers=learner["headers"])

        # Step 2: Teacher schedules a learning session
        sched_time = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        create_res = client.post(
            "/api/learning-sessions",
            headers=teacher["headers"],
            json={
                "connection_id": conn["id"],
                "title": "Python Concurrency Masterclass",
                "skill_name": "Python",
                "description": "Asyncio, threading, and multiprocessing deep dive.",
                "scheduled_at": sched_time,
            },
        )
        assert create_res.status_code == 201, create_res.text
        session = create_res.json()
        session_id = session["id"]

        assert session["title"] == "Python Concurrency Masterclass"
        assert session["skill_name"] == "Python"
        assert session["status"] == "pending"
        assert session["can_join"] is False
        assert session["room_name"].startswith("SkillExchange_")

        # Step 3: Teacher cannot accept their own session
        bad_accept = client.put(f"/api/learning-sessions/{session_id}/accept", headers=teacher["headers"])
        assert bad_accept.status_code == 400

        # Step 4: Learner views session in incoming list
        incoming = client.get("/api/learning-sessions?type=incoming", headers=learner["headers"]).json()
        assert any(s["id"] == session_id for s in incoming)

        # Step 5: Learner accepts session
        accept_res = client.put(f"/api/learning-sessions/{session_id}/accept", headers=learner["headers"])
        assert accept_res.status_code == 200
        accepted_session = accept_res.json()
        assert accepted_session["status"] in ("accepted", "scheduled")
        assert accepted_session["can_join"] is True

        # Step 6: Both see session in upcoming list
        upcoming_t = client.get("/api/learning-sessions?type=upcoming", headers=teacher["headers"]).json()
        assert any(s["id"] == session_id for s in upcoming_t)
        upcoming_l = client.get("/api/learning-sessions?type=upcoming", headers=learner["headers"]).json()
        assert any(s["id"] == session_id for s in upcoming_l)

        # Step 7: Unauthorized user cannot join
        outsider = make_user(client, "Outsider")
        unauth_join = client.post(f"/api/learning-sessions/{session_id}/join", headers=outsider["headers"])
        assert unauth_join.status_code == 403

        # Step 8: Teacher joins the session
        join_t = client.post(f"/api/learning-sessions/{session_id}/join", headers=teacher["headers"])
        assert join_t.status_code == 200, join_t.text
        meet_data = join_t.json()
        assert meet_data["session_id"] == session_id
        assert meet_data["room_name"] == session["room_name"]
        assert "domain" in meet_data
        assert meet_data["status"] == "live"
        assert meet_data["user_info"]["displayName"] == teacher["name"]
        assert meet_data["partner_info"]["id"] == learner["id"]

        # Step 9: Learner joins the same session
        join_l = client.post(f"/api/learning-sessions/{session_id}/join", headers=learner["headers"])
        assert join_l.status_code == 200
        assert join_l.json()["room_name"] == session["room_name"]
        assert join_l.json()["user_info"]["displayName"] == learner["name"]

        # Step 10: Complete the session
        comp_res = client.put(f"/api/learning-sessions/{session_id}/complete", headers=teacher["headers"])
        assert comp_res.status_code == 200
        assert comp_res.json()["status"] == "completed"

        # Step 11: Appears in history, cannot rejoin completed session
        history = client.get("/api/learning-sessions?type=history", headers=learner["headers"]).json()
        assert any(s["id"] == session_id for s in history)

        rejoin = client.post(f"/api/learning-sessions/{session_id}/join", headers=teacher["headers"])
        assert rejoin.status_code == 400

    def test_reject_learning_session(self, client):
        """Recipient can reject a session request."""
        u1 = make_user(client, "User1")
        u2 = make_user(client, "User2")

        conn = client.post(
            "/api/connections",
            headers=u1["headers"],
            json={"receiver_id": u2["id"]},
        ).json()
        client.put(f"/api/connections/{conn['id']}/accept", headers=u2["headers"])

        sess = client.post(
            "/api/learning-sessions",
            headers=u1["headers"],
            json={"connection_id": conn["id"], "title": "Math Tutor", "skill_name": "Math"},
        ).json()

        # Recipient rejects
        rej_res = client.put(f"/api/learning-sessions/{sess['id']}/reject", headers=u2["headers"])
        assert rej_res.status_code == 200
        assert rej_res.json()["status"] == "rejected"

        # Cannot join rejected session
        cant_join = client.post(f"/api/learning-sessions/{sess['id']}/join", headers=u1["headers"])
        assert cant_join.status_code == 400

    def test_cancel_learning_session(self, client):
        """Creator or participant can cancel a session."""
        u1 = make_user(client, "Cancel1")
        u2 = make_user(client, "Cancel2")

        conn = client.post(
            "/api/connections",
            headers=u1["headers"],
            json={"receiver_id": u2["id"]},
        ).json()
        client.put(f"/api/connections/{conn['id']}/accept", headers=u2["headers"])

        sess = client.post(
            "/api/learning-sessions",
            headers=u1["headers"],
            json={"connection_id": conn["id"], "title": "SQL Practice", "skill_name": "SQL"},
        ).json()

        cancel_res = client.put(f"/api/learning-sessions/{sess['id']}/cancel", headers=u1["headers"])
        assert cancel_res.status_code == 200
        assert cancel_res.json()["status"] == "cancelled"
