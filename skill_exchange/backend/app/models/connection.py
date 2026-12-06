from enum import Enum
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    CheckConstraint,
    Index,
    text,
    event,
)
from sqlalchemy.orm import relationship, validates
from sqlalchemy.sql import func
from app.database.session import Base


class ConnectionStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    CANCELLED = "cancelled"

    @classmethod
    def values(cls) -> list[str]:
        return [item.value for item in cls]


class ConnectionRequest(Base):
    __tablename__ = "connection_requests"

    __table_args__ = (
        CheckConstraint(
            "sender_id != receiver_id",
            name="check_connection_sender_ne_receiver",
        ),
        CheckConstraint(
            "status IN ('pending', 'accepted', 'rejected', 'cancelled')",
            name="check_valid_connection_status",
        ),
        Index(
            "uq_pending_connection_request",
            "sender_id",
            "receiver_id",
            unique=True,
            postgresql_where=text("status = 'pending'"),
            sqlite_where=text("status = 'pending'"),
        ),
    )

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    sender_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    receiver_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    message = Column(Text, nullable=True)
    status = Column(
        String(30),
        default=ConnectionStatus.PENDING.value,
        nullable=False,
        index=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    sender = relationship(
        "User",
        foreign_keys=[sender_id],
        back_populates="sent_connections",
    )
    receiver = relationship(
        "User",
        foreign_keys=[receiver_id],
        back_populates="received_connections",
    )
    learning_sessions = relationship(
        "LearningSession",
        back_populates="connection",
        cascade="all, delete-orphan",
    )

    def __init__(self, **kwargs):
        sender_id = kwargs.get("sender_id")
        receiver_id = kwargs.get("receiver_id")
        if sender_id is not None and receiver_id is not None and sender_id == receiver_id:
            raise ValueError("A user cannot send a connection request to themselves.")

        receiver = kwargs.get("receiver")
        if receiver is not None:
            if hasattr(receiver, "can_receive_requests") and not receiver.can_receive_requests():
                raise ValueError("Cannot send request: Inactive or blocked users cannot receive connection requests.")
            elif (
                not getattr(receiver, "is_active", True)
                or getattr(receiver, "is_blocked", False)
                or getattr(receiver, "role", None) == "blocked"
                or getattr(receiver, "status", None) == "blocked"
            ):
                raise ValueError("Cannot send request: Inactive or blocked users cannot receive connection requests.")

            sender = kwargs.get("sender")
            if sender is not None and getattr(sender, "id", None) == getattr(receiver, "id", None) and sender.id is not None:
                raise ValueError("A user cannot send a connection request to themselves.")

        status_val = kwargs.get("status")
        if isinstance(status_val, Enum):
            kwargs["status"] = status_val.value

        super().__init__(**kwargs)

    @validates("sender_id", "receiver_id")
    def validate_sender_receiver(self, key: str, value: int) -> int:
        if key == "sender_id" and self.receiver_id is not None and value == self.receiver_id:
            raise ValueError("A user cannot send a connection request to themselves.")
        if key == "receiver_id" and self.sender_id is not None and value == self.sender_id:
            raise ValueError("A user cannot send a connection request to themselves.")
        return value

    @validates("status")
    def validate_status(self, key: str, value: str) -> str:
        if isinstance(value, Enum):
            value = value.value
        valid_statuses = set(ConnectionStatus.values())
        if value not in valid_statuses:
            raise ValueError(
                f"Invalid status '{value}'. Allowed status values: {', '.join(sorted(valid_statuses))}."
            )
        return value

    def accept(self) -> "ConnectionRequest":
        if self.status != ConnectionStatus.PENDING.value:
            raise ValueError(f"Cannot accept request with status '{self.status}'.")
        self.status = ConnectionStatus.ACCEPTED.value
        return self

    def reject(self) -> "ConnectionRequest":
        if self.status != ConnectionStatus.PENDING.value:
            raise ValueError(f"Cannot reject request with status '{self.status}'.")
        self.status = ConnectionStatus.REJECTED.value
        return self

    def cancel(self) -> "ConnectionRequest":
        if self.status != ConnectionStatus.PENDING.value:
            raise ValueError(f"Cannot cancel request with status '{self.status}'.")
        self.status = ConnectionStatus.CANCELLED.value
        return self

    def __repr__(self) -> str:
        return (
            f"<ConnectionRequest id={self.id} "
            f"sender_id={self.sender_id} -> receiver_id={self.receiver_id} "
            f"status='{self.status}'>"
        )

    def __str__(self) -> str:
        return f"ConnectionRequest #{self.id}: User {self.sender_id} -> User {self.receiver_id} [{self.status}]"

    def to_dict(self, include_users: bool = False) -> dict:
        data = {
            "id": self.id,
            "sender_id": self.sender_id,
            "receiver_id": self.receiver_id,
            "message": self.message,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_users:
            if self.sender:
                data["sender"] = self.sender.to_dict()
            if self.receiver:
                data["receiver"] = self.receiver.to_dict()
        return data


ContactRequest = ConnectionRequest
Connection = ConnectionRequest


@event.listens_for(ConnectionRequest, "before_insert")
def validate_connection_request_before_insert(mapper, connection, target):
    if target.sender_id == target.receiver_id:
        raise ValueError("A user cannot send a connection request to themselves.")

    if target.receiver_id is not None:
        user_row = connection.execute(
            text("SELECT is_active, is_blocked, role FROM users WHERE id = :rid"),
            {"rid": target.receiver_id},
        ).fetchone()
        if user_row:
            is_active, is_blocked, role = user_row[0], user_row[1], user_row[2]
            if not is_active:
                raise ValueError("Cannot send request: Inactive users cannot receive connection requests.")
            if is_blocked or role == "blocked":
                raise ValueError("Cannot send request: Blocked users cannot receive connection requests.")

    if target.status == ConnectionStatus.PENDING.value:
        dup = connection.execute(
            text("""
                SELECT id FROM connection_requests 
                WHERE ((sender_id = :s AND receiver_id = :r) OR (sender_id = :r AND receiver_id = :s))
                AND status = 'pending'
            """),
            {"s": target.sender_id, "r": target.receiver_id},
        ).fetchone()
        if dup:
            raise ValueError("A pending connection request already exists between these users.")


@event.listens_for(ConnectionRequest, "before_update")
def validate_connection_request_before_update(mapper, connection, target):
    if target.sender_id == target.receiver_id:
        raise ValueError("A user cannot send a connection request to themselves.")

    if target.status == ConnectionStatus.PENDING.value:
        if target.receiver_id is not None:
            user_row = connection.execute(
                text("SELECT is_active, is_blocked, role FROM users WHERE id = :rid"),
                {"rid": target.receiver_id},
            ).fetchone()
            if user_row:
                is_active, is_blocked, role = user_row[0], user_row[1], user_row[2]
                if not is_active:
                    raise ValueError("Cannot send request: Inactive users cannot receive connection requests.")
                if is_blocked or role == "blocked":
                    raise ValueError("Cannot send request: Blocked users cannot receive connection requests.")

        dup = connection.execute(
            text("""
                SELECT id FROM connection_requests 
                WHERE ((sender_id = :s AND receiver_id = :r) OR (sender_id = :r AND receiver_id = :s))
                AND status = 'pending'
                AND id != :id
            """),
            {"s": target.sender_id, "r": target.receiver_id, "id": target.id},
        ).fetchone()
        if dup:
            raise ValueError("A pending connection request already exists between these users.")


@event.listens_for(ConnectionRequest.__table__, "after_create")
def create_connection_views(target, connection, **kw):
    try:
        if connection.dialect.name == "postgresql":
            connection.execute(text("CREATE OR REPLACE VIEW contact_requests AS SELECT * FROM connection_requests;"))
            connection.execute(text("CREATE OR REPLACE VIEW connections AS SELECT * FROM connection_requests;"))
        else:
            connection.execute(text("CREATE VIEW IF NOT EXISTS contact_requests AS SELECT * FROM connection_requests;"))
            connection.execute(text("CREATE VIEW IF NOT EXISTS connections AS SELECT * FROM connection_requests;"))
    except Exception:
        pass


@event.listens_for(ConnectionRequest.__table__, "before_drop")
def drop_connection_views(target, connection, **kw):
    try:
        connection.execute(text("DROP VIEW IF EXISTS contact_requests;"))
        connection.execute(text("DROP VIEW IF EXISTS connections;"))
    except Exception:
        pass
