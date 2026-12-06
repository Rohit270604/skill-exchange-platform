import pytest
from datetime import datetime, timezone
import time
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text

from app.models.user import User
from app.models.connection import (
    ConnectionRequest,
    ContactRequest,
    Connection,
    ConnectionStatus,
)
from app.auth.security import hash_password


class TestConnectionDatabaseModel:
    """
    Test suite for the Connection Module database (ContactRequest / Connection table).
    Verifies all schema fields, relationship mappings, and the 5 critical business rules:
    1. A user cannot send a request to themselves.
    2. Duplicate pending requests should not be allowed.
    3. Sender and receiver must be valid users.
    4. Blocked/inactive users cannot receive requests.
    5. Keep created and updated timestamps.
    """

    @pytest.fixture
    def users(self, db_session: Session):
        """Create sample users for testing."""
        u1 = User(
            name="Alice Walker",
            email="alice.conn@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=True,
            is_blocked=False,
        )
        u2 = User(
            name="Bob Martinez",
            email="bob.conn@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=True,
            is_blocked=False,
        )
        u3_inactive = User(
            name="Inactive Charlie",
            email="charlie.inactive@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=False,
            is_blocked=False,
        )
        u4_blocked = User(
            name="Blocked David",
            email="david.blocked@example.com",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=True,
            is_blocked=True,
        )
        u5_role_blocked = User(
            name="Blocked Role Eve",
            email="eve.blocked@example.com",
            password_hash=hash_password("Password123!"),
            role="blocked",
            is_active=True,
            is_blocked=False,
        )
        db_session.add_all([u1, u2, u3_inactive, u4_blocked, u5_role_blocked])
        db_session.commit()
        return {
            "alice": u1,
            "bob": u2,
            "inactive": u3_inactive,
            "blocked": u4_blocked,
            "role_blocked": u5_role_blocked,
        }

    # -------------------------------------------------------------------------
    # Schema Fields & Table Setup Tests
    # -------------------------------------------------------------------------

    def test_connection_table_fields(self, db_session: Session, users):
        """Verify all requested fields: id, sender_id, receiver_id, message, status, created_at, updated_at."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Hi Bob, would love to connect and exchange knowledge!",
            status="pending",
        )
        db_session.add(req)
        db_session.commit()
        db_session.refresh(req)

        assert req.id is not None
        assert req.sender_id == users["alice"].id
        assert req.receiver_id == users["bob"].id
        assert req.message == "Hi Bob, would love to connect and exchange knowledge!"
        assert req.status == "pending"
        assert isinstance(req.created_at, datetime)
        assert isinstance(req.updated_at, datetime)

    def test_connection_status_values(self, db_session: Session, users):
        """Verify status values: pending, accepted, rejected, cancelled."""
        # 1. Default status is pending
        req1 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
        )
        db_session.add(req1)
        db_session.commit()
        db_session.refresh(req1)
        assert req1.status == "pending"

        # 2. Accepted status transition
        req1.accept()
        db_session.commit()
        db_session.refresh(req1)
        assert req1.status == "accepted"

        # 3. Rejected status
        req2 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            status="rejected",
        )
        db_session.add(req2)
        db_session.commit()
        assert req2.status == "rejected"

        # 4. Cancelled status
        req3 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            status="cancelled",
        )
        db_session.add(req3)
        db_session.commit()
        assert req3.status == "cancelled"

    def test_invalid_status_rejected(self, db_session: Session, users):
        """Invalid status values must be rejected."""
        with pytest.raises(ValueError, match="Invalid status"):
            ConnectionRequest(
                sender_id=users["alice"].id,
                receiver_id=users["bob"].id,
                status="invalid_status",
            )

    # -------------------------------------------------------------------------
    # Rule 1: A user cannot send a request to themselves
    # -------------------------------------------------------------------------

    def test_rule_1_self_request_prevented_init(self, users):
        """Rule 1: Instantiating request where sender == receiver raises ValueError."""
        with pytest.raises(ValueError, match="cannot send a connection request to themselves"):
            ConnectionRequest(
                sender_id=users["alice"].id,
                receiver_id=users["alice"].id,
            )

    def test_rule_1_self_request_prevented_assignment(self, users):
        """Rule 1: Setting receiver_id to sender_id raises ValueError."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
        )
        with pytest.raises(ValueError, match="cannot send a connection request to themselves"):
            req.receiver_id = users["alice"].id

    def test_rule_1_self_request_prevented_via_helper(self, users):
        """Rule 1: user.send_connection_request(user) raises ValueError."""
        with pytest.raises(ValueError, match="cannot send a connection request to themselves"):
            users["alice"].send_connection_request(users["alice"])

    # -------------------------------------------------------------------------
    # Rule 2: Duplicate pending requests should not be allowed
    # -------------------------------------------------------------------------

    def test_rule_2_duplicate_pending_same_direction(self, db_session: Session, users):
        """Rule 2: Creating a second pending request from Alice to Bob must be prevented."""
        req1 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="First request",
        )
        db_session.add(req1)
        db_session.commit()

        # Second pending request in the same direction
        req2 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Second duplicate request",
        )
        db_session.add(req2)
        with pytest.raises((ValueError, IntegrityError)):
            db_session.commit()
        db_session.rollback()

    def test_rule_2_duplicate_pending_reverse_direction(self, db_session: Session, users):
        """Rule 2: While Alice's request to Bob is pending, Bob sending to Alice is prevented."""
        req1 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            status="pending",
        )
        db_session.add(req1)
        db_session.commit()

        # Reverse pending request from Bob to Alice
        req2 = ConnectionRequest(
            sender_id=users["bob"].id,
            receiver_id=users["alice"].id,
            status="pending",
        )
        db_session.add(req2)
        with pytest.raises(ValueError, match="already exists"):
            db_session.commit()
        db_session.rollback()

    def test_rule_2_allowed_after_not_pending(self, db_session: Session, users):
        """Once previous request is accepted, rejected, or cancelled, a new request is allowed."""
        req1 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            status="pending",
        )
        db_session.add(req1)
        db_session.commit()

        # Accept req1
        req1.accept()
        db_session.commit()
        assert req1.status == "accepted"

        # Now sending a new request between them is permitted
        req2 = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Follow-up connection",
            status="pending",
        )
        db_session.add(req2)
        db_session.commit()
        assert req2.id is not None
        assert req2.status == "pending"

    # -------------------------------------------------------------------------
    # Rule 3: Sender and receiver must be valid users
    # -------------------------------------------------------------------------

    def test_rule_3_foreign_keys_and_relationships(self, db_session: Session, users):
        """Rule 3: Sender and receiver foreign keys link properly to User models."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Connection greeting",
        )
        db_session.add(req)
        db_session.commit()
        db_session.refresh(req)

        # Direct relationship navigation
        assert req.sender.id == users["alice"].id
        assert req.sender.email == users["alice"].email
        assert req.receiver.id == users["bob"].id
        assert req.receiver.email == users["bob"].email

        # Bidirectional relationship on User
        assert req in users["alice"].sent_connections
        assert req in users["bob"].received_connections

    def test_rule_3_cascade_delete(self, db_session: Session, users):
        """Deleting a user cascades and removes their connection requests."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
        )
        db_session.add(req)
        db_session.commit()
        req_id = req.id

        # Delete sender
        db_session.delete(users["alice"])
        db_session.commit()

        # ConnectionRequest should be deleted by cascade
        found = db_session.query(ConnectionRequest).filter_by(id=req_id).first()
        assert found is None

    # -------------------------------------------------------------------------
    # Rule 4: Blocked/inactive users cannot receive requests
    # -------------------------------------------------------------------------

    def test_rule_4_inactive_user_cannot_receive(self, db_session: Session, users):
        """Rule 4: Sending connection request to inactive user raises ValueError."""
        # 1. Via User instance in constructor
        with pytest.raises(ValueError, match="Inactive or blocked users cannot receive"):
            ConnectionRequest(
                sender=users["alice"],
                receiver=users["inactive"],
            )

        # 2. Via user.send_connection_request helper
        with pytest.raises(ValueError, match="Inactive or blocked users cannot receive"):
            users["alice"].send_connection_request(users["inactive"])

        # 3. Via database insertion with ID
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["inactive"].id,
        )
        db_session.add(req)
        with pytest.raises(ValueError, match="Inactive users cannot receive connection requests"):
            db_session.commit()
        db_session.rollback()

    def test_rule_4_blocked_user_cannot_receive(self, db_session: Session, users):
        """Rule 4: Sending connection request to is_blocked=True user raises ValueError."""
        with pytest.raises(ValueError, match="Inactive or blocked users cannot receive"):
            ConnectionRequest(
                sender=users["alice"],
                receiver=users["blocked"],
            )

        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["blocked"].id,
        )
        db_session.add(req)
        with pytest.raises(ValueError, match="Blocked users cannot receive connection requests"):
            db_session.commit()
        db_session.rollback()

    def test_rule_4_role_blocked_user_cannot_receive(self, db_session: Session, users):
        """Rule 4: Sending connection request to user with role='blocked' raises ValueError."""
        with pytest.raises(ValueError, match="Inactive or blocked users cannot receive"):
            ConnectionRequest(
                sender=users["alice"],
                receiver=users["role_blocked"],
            )

        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["role_blocked"].id,
        )
        db_session.add(req)
        with pytest.raises(ValueError, match="Blocked users cannot receive connection requests"):
            db_session.commit()
        db_session.rollback()

    def test_rule_4_can_receive_requests_predicate(self, users):
        """Verify User.can_receive_requests predicate."""
        assert users["alice"].can_receive_requests() is True
        assert users["bob"].can_receive_requests() is True
        assert users["inactive"].can_receive_requests() is False
        assert users["blocked"].can_receive_requests() is False
        assert users["role_blocked"].can_receive_requests() is False

    # -------------------------------------------------------------------------
    # Rule 5: Keep created and updated timestamps
    # -------------------------------------------------------------------------

    def test_rule_5_created_and_updated_timestamps(self, db_session: Session, users):
        """Rule 5: Verify created_at and updated_at timestamps are populated and maintained."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Time check",
        )
        db_session.add(req)
        db_session.commit()
        db_session.refresh(req)

        initial_created = req.created_at
        initial_updated = req.updated_at
        assert initial_created is not None
        assert initial_updated is not None

        # Modify record and verify updated_at
        time.sleep(0.01)
        req.message = "Updated message"
        db_session.commit()
        db_session.refresh(req)

        assert req.updated_at >= initial_updated

    # -------------------------------------------------------------------------
    # Relationships, Convenience Properties & Aliases
    # -------------------------------------------------------------------------

    def test_user_connection_convenience_properties(self, db_session: Session, users):
        """Verify User properties: sent_contact_requests, received_contact_requests, connections, etc."""
        req1 = users["alice"].send_connection_request(users["bob"], message="Let's connect")
        db_session.commit()

        assert req1 in users["alice"].sent_contact_requests
        assert req1 in users["bob"].received_contact_requests
        assert req1 in users["alice"].pending_outgoing_requests
        assert req1 in users["bob"].pending_incoming_requests
        assert req1 in users["alice"].connections
        assert len(users["alice"].accepted_connections) == 0

        # Accept request
        req1.accept()
        db_session.commit()

        assert req1 in users["alice"].accepted_connections
        assert len(users["alice"].pending_outgoing_requests) == 0

    def test_model_representation_and_dict(self, db_session: Session, users):
        """Verify __repr__, __str__, and to_dict methods."""
        req = ConnectionRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Test serialization",
        )
        db_session.add(req)
        db_session.commit()
        db_session.refresh(req)

        # __repr__ and __str__
        assert "<ConnectionRequest id=" in repr(req)
        assert f"sender_id={users['alice'].id}" in repr(req)
        assert "status='pending'" in repr(req)
        assert f"User {users['alice'].id} -> User {users['bob'].id}" in str(req)

        # to_dict
        d = req.to_dict()
        assert d["id"] == req.id
        assert d["sender_id"] == users["alice"].id
        assert d["receiver_id"] == users["bob"].id
        assert d["message"] == "Test serialization"
        assert d["status"] == "pending"
        assert d["created_at"] is not None
        assert d["updated_at"] is not None

        # to_dict with users
        d_users = req.to_dict(include_users=True)
        assert "sender" in d_users
        assert d_users["sender"]["email"] == users["alice"].email
        assert "receiver" in d_users
        assert d_users["receiver"]["email"] == users["bob"].email

    def test_class_and_table_aliases(self, db_session: Session, users):
        """Verify ContactRequest and Connection class aliases and SQL views."""
        # Class aliases identity
        assert ContactRequest is ConnectionRequest
        assert Connection is ConnectionRequest

        req = ContactRequest(
            sender_id=users["alice"].id,
            receiver_id=users["bob"].id,
            message="Contact request test",
        )
        assert isinstance(req, ConnectionRequest)
        assert isinstance(req, ContactRequest)
        assert isinstance(req, Connection)

        db_session.add(req)
        db_session.commit()

        # Query via ConnectionRequest
        res1 = db_session.query(ConnectionRequest).filter_by(id=req.id).first()
        assert res1 is not None

        # Query via ContactRequest
        res2 = db_session.query(ContactRequest).filter_by(id=req.id).first()
        assert res2 is not None

        # Query via SQL views
        rows_contact = db_session.execute(text("SELECT id, status FROM contact_requests WHERE id = :id"), {"id": req.id}).fetchall()
        assert len(rows_contact) == 1
        assert rows_contact[0][1] == "pending"

        rows_conn = db_session.execute(text("SELECT id, status FROM connections WHERE id = :id"), {"id": req.id}).fetchall()
        assert len(rows_conn) == 1
        assert rows_conn[0][1] == "pending"
