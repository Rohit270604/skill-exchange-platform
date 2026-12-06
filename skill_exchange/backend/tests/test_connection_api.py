import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.connection import ConnectionRequest, ConnectionStatus
from app.auth.security import hash_password, create_access_token


@pytest.fixture
def test_users(db_session: Session):
    """
    Creates distinct test users with various roles and statuses:
    - user1: Alice (Active)
    - user2: Bob (Active)
    - user3: Charlie (Active third-party)
    - inactive_user: David (is_active=False)
    - blocked_user: Eve (is_blocked=True)
    - role_blocked_user: Frank (role='blocked')
    """
    u1 = User(
        name="Alice Walker",
        email="alice.api@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
        is_blocked=False,
    )
    u2 = User(
        name="Bob Martinez",
        email="bob.api@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
        is_blocked=False,
    )
    u3 = User(
        name="Charlie Davis",
        email="charlie.api@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
        is_blocked=False,
    )
    u_inactive = User(
        name="Inactive David",
        email="david.inactive.api@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=False,
        is_blocked=False,
    )
    u_blocked = User(
        name="Blocked Eve",
        email="eve.blocked.api@example.com",
        password_hash=hash_password("Password123!"),
        role="user",
        is_active=True,
        is_blocked=True,
    )
    u_role_blocked = User(
        name="Role Blocked Frank",
        email="frank.roleblocked.api@example.com",
        password_hash=hash_password("Password123!"),
        role="blocked",
        is_active=True,
        is_blocked=False,
    )

    db_session.add_all([u1, u2, u3, u_inactive, u_blocked, u_role_blocked])
    db_session.commit()

    return {
        "alice": u1,
        "bob": u2,
        "charlie": u3,
        "inactive": u_inactive,
        "blocked": u_blocked,
        "role_blocked": u_role_blocked,
    }


def auth_headers_for(user: User) -> dict:
    """Helper to generate Authorization header for a given user."""
    token = create_access_token(data={"sub": str(user.id), "user_id": user.id, "email": user.email})
    return {"Authorization": f"Bearer {token}"}


class TestConnectionAPIAuthorization:
    """Tests for all possible authentication & authorization cases."""

    def test_unauthenticated_requests_fail(self, client: TestClient):
        """All Connection API endpoints must require authentication (HTTP 401)."""
        # POST /api/connections
        res = client.post("/api/connections", json={"receiver_id": 2, "message": "Hi"})
        assert res.status_code == 401

        # GET /api/connections/received
        res = client.get("/api/connections/received")
        assert res.status_code == 401

        # GET /api/connections/sent
        res = client.get("/api/connections/sent")
        assert res.status_code == 401

        # PUT /api/connections/{id}/accept
        res = client.put("/api/connections/1/accept")
        assert res.status_code == 401

        # PUT /api/connections/{id}/reject
        res = client.put("/api/connections/1/reject")
        assert res.status_code == 401

        # DELETE /api/connections/{id}
        res = client.delete("/api/connections/1")
        assert res.status_code == 401

    def test_invalid_token_fails(self, client: TestClient):
        """Passing an invalid or malformed token must return HTTP 401."""
        bad_headers = {"Authorization": "Bearer completely_invalid_jwt_token"}
        res = client.get("/api/connections/received", headers=bad_headers)
        assert res.status_code == 401

    def test_inactive_user_cannot_access_apis(self, client: TestClient, test_users):
        """Inactive user account must be rejected with HTTP 403 Forbidden."""
        inactive_headers = auth_headers_for(test_users["inactive"])
        res = client.get("/api/connections/received", headers=inactive_headers)
        assert res.status_code == 403
        assert "inactive" in res.json()["detail"].lower()


class TestSendConnectionRequestAPI:
    """Tests for POST /api/connections."""

    def test_send_connection_request_success(self, client: TestClient, test_users):
        """Active user can successfully send a connection request with message."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {
            "receiver_id": test_users["bob"].id,
            "message": "Hi Bob, I'd love to connect and share React tips!",
        }
        res = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res.status_code == 201

        data = res.json()
        assert data["id"] is not None
        assert data["sender_id"] == test_users["alice"].id
        assert data["receiver_id"] == test_users["bob"].id
        assert data["sender_name"] == "Alice Walker"
        assert data["receiver_name"] == "Bob Martinez"
        assert data["message"] == "Hi Bob, I'd love to connect and share React tips!"
        assert data["status"] == "pending"
        assert "created_at" in data
        assert "updated_at" in data

    def test_send_connection_request_without_message(self, client: TestClient, test_users):
        """Active user can send connection request without a message."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {"receiver_id": test_users["charlie"].id}
        res = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res.status_code == 201
        assert res.json()["message"] is None
        assert res.json()["status"] == "pending"

    def test_cannot_send_request_to_self(self, client: TestClient, test_users):
        """Rule 1: A user cannot send a request to themselves (HTTP 400)."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {"receiver_id": test_users["alice"].id, "message": "Self connect"}
        res = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res.status_code == 400
        assert "cannot send a connection request to yourself" in res.json()["detail"]

    def test_cannot_send_to_non_existent_user(self, client: TestClient, test_users):
        """Rule 3: Target user must exist in the database (HTTP 404)."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {"receiver_id": 99999, "message": "Ghost user"}
        res = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res.status_code == 404
        assert "Receiver user not found" in res.json()["detail"]

    def test_invalid_receiver_id_validation(self, client: TestClient, test_users):
        """Invalid receiver_id (<= 0) returns HTTP 422 Unprocessable Entity."""
        alice_headers = auth_headers_for(test_users["alice"])
        res = client.post("/api/connections", json={"receiver_id": 0}, headers=alice_headers)
        assert res.status_code == 422

        res_neg = client.post("/api/connections", json={"receiver_id": -5}, headers=alice_headers)
        assert res_neg.status_code == 422

    def test_cannot_send_to_inactive_user(self, client: TestClient, test_users):
        """Rule 4: Target user cannot be inactive (HTTP 400)."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {"receiver_id": test_users["inactive"].id, "message": "Hi inactive"}
        res = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res.status_code == 400
        assert "inactive" in res.json()["detail"].lower()

    def test_cannot_send_to_blocked_user(self, client: TestClient, test_users):
        """Rule 4: Target user cannot be blocked (HTTP 400)."""
        alice_headers = auth_headers_for(test_users["alice"])
        # is_blocked=True
        res1 = client.post(
            "/api/connections",
            json={"receiver_id": test_users["blocked"].id},
            headers=alice_headers,
        )
        assert res1.status_code == 400
        assert "blocked" in res1.json()["detail"].lower()

        # role='blocked'
        res2 = client.post(
            "/api/connections",
            json={"receiver_id": test_users["role_blocked"].id},
            headers=alice_headers,
        )
        assert res2.status_code == 400
        assert "blocked" in res2.json()["detail"].lower()

    def test_blocked_user_cannot_send_request(self, client: TestClient, test_users):
        """Blocked user attempting to send connection request gets HTTP 403 Forbidden."""
        blocked_headers = auth_headers_for(test_users["blocked"])
        res = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id},
            headers=blocked_headers,
        )
        assert res.status_code == 403
        assert "blocked" in res.json()["detail"].lower()

    def test_duplicate_pending_request_prevented_same_direction(self, client: TestClient, test_users):
        """Rule 2: Duplicate pending request from Alice to Bob returns HTTP 400."""
        alice_headers = auth_headers_for(test_users["alice"])
        payload = {"receiver_id": test_users["bob"].id, "message": "Initial"}
        res1 = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res1.status_code == 201

        # Duplicate attempt
        res2 = client.post("/api/connections", json=payload, headers=alice_headers)
        assert res2.status_code == 400
        assert "already exists" in res2.json()["detail"].lower()

    def test_duplicate_pending_request_prevented_reverse_direction(self, client: TestClient, test_users):
        """Rule 2: While Alice->Bob is pending, Bob sending to Alice returns HTTP 400."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        res1 = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        assert res1.status_code == 201

        # Bob tries to send request to Alice
        res2 = client.post("/api/connections", json={"receiver_id": test_users["alice"].id}, headers=bob_headers)
        assert res2.status_code == 400
        assert "already exists" in res2.json()["detail"].lower()


class TestGetConnectionsAPI:
    """Tests for GET /api/connections/received and GET /api/connections/sent."""

    def test_get_received_and_sent_connections(self, client: TestClient, test_users):
        """Verify proper filtering of received vs sent connections."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        # Alice sends to Bob
        client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id, "message": "Alice to Bob"},
            headers=alice_headers,
        )

        # Bob checks received
        res_bob_recv = client.get("/api/connections/received", headers=bob_headers)
        assert res_bob_recv.status_code == 200
        recv_data = res_bob_recv.json()
        assert len(recv_data) == 1
        assert recv_data[0]["sender_id"] == test_users["alice"].id
        assert recv_data[0]["message"] == "Alice to Bob"
        assert recv_data[0]["status"] == "pending"

        # Alice checks received (should be empty)
        res_alice_recv = client.get("/api/connections/received", headers=alice_headers)
        assert res_alice_recv.status_code == 200
        assert len(res_alice_recv.json()) == 0

        # Alice checks sent
        res_alice_sent = client.get("/api/connections/sent", headers=alice_headers)
        assert res_alice_sent.status_code == 200
        sent_data = res_alice_sent.json()
        assert len(sent_data) == 1
        assert sent_data[0]["receiver_id"] == test_users["bob"].id
        assert sent_data[0]["status"] == "pending"

        # Bob checks sent (should be empty)
        res_bob_sent = client.get("/api/connections/sent", headers=bob_headers)
        assert res_bob_sent.status_code == 200
        assert len(res_bob_sent.json()) == 0

    def test_status_filter_on_lists(self, client: TestClient, test_users):
        """Status query parameter filters properly on sent and received endpoints."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        # Send request and accept it
        post_res = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id},
            headers=alice_headers,
        )
        conn_id = post_res.json()["id"]
        client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)

        # Query received with status=accepted
        res_acc = client.get("/api/connections/received?status=accepted", headers=bob_headers)
        assert res_acc.status_code == 200
        assert len(res_acc.json()) == 1

        # Query received with status=pending (should be 0)
        res_pen = client.get("/api/connections/received?status=pending", headers=bob_headers)
        assert res_pen.status_code == 200
        assert len(res_pen.json()) == 0


class TestAcceptConnectionAPI:
    """Tests for PUT /api/connections/{id}/accept."""

    def test_receiver_can_accept_connection(self, client: TestClient, test_users):
        """Receiver (Bob) can accept Alice's pending request."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id, "message": "Let's connect"},
            headers=alice_headers,
        )
        conn_id = post_res.json()["id"]

        # Bob accepts
        accept_res = client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)
        assert accept_res.status_code == 200
        assert accept_res.json()["id"] == conn_id
        assert accept_res.json()["status"] == "accepted"

    def test_sender_cannot_accept_own_request(self, client: TestClient, test_users):
        """Security: Sender (Alice) cannot accept her own request (HTTP 403 Forbidden)."""
        alice_headers = auth_headers_for(test_users["alice"])

        post_res = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id},
            headers=alice_headers,
        )
        conn_id = post_res.json()["id"]

        # Alice tries to accept
        res = client.put(f"/api/connections/{conn_id}/accept", headers=alice_headers)
        assert res.status_code == 403
        assert "only the receiver can accept" in res.json()["detail"].lower()

    def test_third_party_cannot_accept_request(self, client: TestClient, test_users):
        """Security: Unrelated user (Charlie) cannot accept request between Alice and Bob (HTTP 403)."""
        alice_headers = auth_headers_for(test_users["alice"])
        charlie_headers = auth_headers_for(test_users["charlie"])

        post_res = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id},
            headers=alice_headers,
        )
        conn_id = post_res.json()["id"]

        # Charlie tries to accept
        res = client.put(f"/api/connections/{conn_id}/accept", headers=charlie_headers)
        assert res.status_code == 403
        assert "not authorized" in res.json()["detail"].lower()

    def test_cannot_accept_already_accepted_request(self, client: TestClient, test_users):
        """Accepting an already accepted connection returns HTTP 400 Bad Request."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]
        client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)

        # Accept again
        res2 = client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)
        assert res2.status_code == 400
        assert "already accepted" in res2.json()["detail"].lower()

    def test_accept_non_existent_request_fails(self, client: TestClient, test_users):
        """Accepting non-existent request ID returns HTTP 404 Not Found."""
        bob_headers = auth_headers_for(test_users["bob"])
        res = client.put("/api/connections/99999/accept", headers=bob_headers)
        assert res.status_code == 404


class TestRejectConnectionAPI:
    """Tests for PUT /api/connections/{id}/reject."""

    def test_receiver_can_reject_connection(self, client: TestClient, test_users):
        """Receiver (Bob) can reject Alice's pending request."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Bob rejects
        reject_res = client.put(f"/api/connections/{conn_id}/reject", headers=bob_headers)
        assert reject_res.status_code == 200
        assert reject_res.json()["id"] == conn_id
        assert reject_res.json()["status"] == "rejected"

    def test_sender_cannot_reject_own_request(self, client: TestClient, test_users):
        """Security: Sender (Alice) cannot reject her own request (HTTP 403 Forbidden)."""
        alice_headers = auth_headers_for(test_users["alice"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Alice tries to reject
        res = client.put(f"/api/connections/{conn_id}/reject", headers=alice_headers)
        assert res.status_code == 403
        assert "only the receiver can reject" in res.json()["detail"].lower()

    def test_third_party_cannot_reject_request(self, client: TestClient, test_users):
        """Security: Unrelated user (Charlie) cannot reject Alice and Bob's request (HTTP 403)."""
        alice_headers = auth_headers_for(test_users["alice"])
        charlie_headers = auth_headers_for(test_users["charlie"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Charlie tries to reject
        res = client.put(f"/api/connections/{conn_id}/reject", headers=charlie_headers)
        assert res.status_code == 403
        assert "not authorized" in res.json()["detail"].lower()

    def test_cannot_reject_already_accepted_request(self, client: TestClient, test_users):
        """Cannot reject an already accepted connection (HTTP 400 Bad Request)."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]
        client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)

        # Attempt to reject after accepting
        res = client.put(f"/api/connections/{conn_id}/reject", headers=bob_headers)
        assert res.status_code == 400
        assert "only pending requests can be rejected" in res.json()["detail"].lower()


class TestCancelConnectionAPI:
    """Tests for DELETE /api/connections/{id}."""

    def test_sender_can_cancel_pending_request(self, client: TestClient, test_users):
        """Sender (Alice) can cancel her pending request."""
        alice_headers = auth_headers_for(test_users["alice"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Alice cancels
        cancel_res = client.delete(f"/api/connections/{conn_id}", headers=alice_headers)
        assert cancel_res.status_code == 200
        data = cancel_res.json()
        assert data["id"] == conn_id
        assert data["status"] == "cancelled"
        assert "cancelled successfully" in data["message"].lower()

    def test_receiver_cannot_cancel_request(self, client: TestClient, test_users):
        """Security: Receiver (Bob) cannot cancel Alice's request (HTTP 403 Forbidden)."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Bob tries to cancel
        res = client.delete(f"/api/connections/{conn_id}", headers=bob_headers)
        assert res.status_code == 403
        assert "only the sender can cancel" in res.json()["detail"].lower()

    def test_third_party_cannot_cancel_request(self, client: TestClient, test_users):
        """Security: Third-party (Charlie) cannot cancel request (HTTP 403 Forbidden)."""
        alice_headers = auth_headers_for(test_users["alice"])
        charlie_headers = auth_headers_for(test_users["charlie"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]

        # Charlie tries to cancel
        res = client.delete(f"/api/connections/{conn_id}", headers=charlie_headers)
        assert res.status_code == 403
        assert "not authorized" in res.json()["detail"].lower()

    def test_cannot_cancel_accepted_request(self, client: TestClient, test_users):
        """Sender cannot cancel an already accepted request (HTTP 400 Bad Request)."""
        alice_headers = auth_headers_for(test_users["alice"])
        bob_headers = auth_headers_for(test_users["bob"])

        post_res = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res.json()["id"]
        client.put(f"/api/connections/{conn_id}/accept", headers=bob_headers)

        # Alice attempts to cancel after accepted
        res = client.delete(f"/api/connections/{conn_id}", headers=alice_headers)
        assert res.status_code == 400
        assert "only pending connection requests can be cancelled" in res.json()["detail"].lower()

    def test_can_send_new_request_after_cancellation(self, client: TestClient, test_users):
        """After Alice cancels request to Bob, Alice can send a new connection request."""
        alice_headers = auth_headers_for(test_users["alice"])

        post_res1 = client.post("/api/connections", json={"receiver_id": test_users["bob"].id}, headers=alice_headers)
        conn_id = post_res1.json()["id"]

        # Alice cancels
        client.delete(f"/api/connections/{conn_id}", headers=alice_headers)

        # Alice sends new request
        post_res2 = client.post(
            "/api/connections",
            json={"receiver_id": test_users["bob"].id, "message": "Second attempt after cancel"},
            headers=alice_headers,
        )
        assert post_res2.status_code == 201
        assert post_res2.json()["id"] != conn_id
        assert post_res2.json()["status"] == "pending"
