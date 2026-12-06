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
)
from sqlalchemy.orm import relationship, validates
from sqlalchemy.sql import func
from app.database.session import Base


class LearningSessionStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    SCHEDULED = "scheduled"
    LIVE = "live"
    COMPLETED = "completed"
    CANCELLED = "cancelled"

    @classmethod
    def values(cls) -> list[str]:
        return [item.value for item in cls]


class LearningSession(Base):
    __tablename__ = "learning_sessions"

    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'accepted', 'rejected', 'scheduled', 'live', 'completed', 'cancelled')",
            name="check_valid_learning_session_status",
        ),
        Index("ix_learning_sessions_connection_status", "connection_id", "status"),
    )

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    connection_id = Column(
        Integer,
        ForeignKey("connection_requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_by = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(200), nullable=False)
    skill_name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    room_name = Column(String(150), unique=True, index=True, nullable=False)
    status = Column(
        String(30),
        default=LearningSessionStatus.PENDING.value,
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

    connection = relationship(
        "ConnectionRequest",
        back_populates="learning_sessions",
    )
    creator = relationship(
        "User",
        foreign_keys=[created_by],
        back_populates="created_learning_sessions",
    )

    @validates("status")
    def validate_status(self, key: str, value: str) -> str:
        if isinstance(value, Enum):
            value = value.value
        valid_statuses = set(LearningSessionStatus.values())
        if value not in valid_statuses:
            raise ValueError(
                f"Invalid status '{value}'. Allowed status values: {', '.join(sorted(valid_statuses))}."
            )
        return value

    def is_participant(self, user_id: int) -> bool:
        """Check if user_id is one of the two participants in this session's connection."""
        if not self.connection:
            return False
        return user_id in (self.connection.sender_id, self.connection.receiver_id)

    def get_recipient_id(self) -> int:
        """Get the participant who did NOT create this session request."""
        if not self.connection:
            return None
        if self.created_by == self.connection.sender_id:
            return self.connection.receiver_id
        return self.connection.sender_id

    def get_partner_id(self, current_user_id: int) -> int:
        """Get the other participant relative to current_user_id."""
        if not self.connection:
            return None
        if current_user_id == self.connection.sender_id:
            return self.connection.receiver_id
        return self.connection.sender_id

    @property
    def can_join(self) -> bool:
        """Only accepted, scheduled, or already live sessions can be joined."""
        return self.status in (
            LearningSessionStatus.ACCEPTED.value,
            LearningSessionStatus.SCHEDULED.value,
            LearningSessionStatus.LIVE.value,
        )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "connection_id": self.connection_id,
            "created_by": self.created_by,
            "title": self.title,
            "skill_name": self.skill_name,
            "description": self.description,
            "scheduled_at": self.scheduled_at.isoformat() if self.scheduled_at else None,
            "room_name": self.room_name,
            "status": self.status,
            "can_join": self.can_join,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
