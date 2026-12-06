from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.session import Base


class SkillExchange(Base):
    __tablename__ = "skill_exchanges"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    requester_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    receiver_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    offered_skill_id = Column(Integer, ForeignKey("skills.id", ondelete="SET NULL"), nullable=True)
    requested_skill_id = Column(Integer, ForeignKey("skills.id", ondelete="SET NULL"), nullable=True)

    status = Column(String(30), default="pending", nullable=False)
    message = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    requester = relationship("User", foreign_keys=[requester_id], back_populates="sent_exchanges")
    receiver = relationship("User", foreign_keys=[receiver_id], back_populates="received_exchanges")
    offered_skill = relationship("Skill", foreign_keys=[offered_skill_id])
    requested_skill = relationship("Skill", foreign_keys=[requested_skill_id])

    def __repr__(self) -> str:
        return (
            f"<SkillExchange id={self.id} "
            f"requester_id={self.requester_id} -> receiver_id={self.receiver_id} "
            f"status='{self.status}'>"
        )

    def __str__(self) -> str:
        return f"Exchange #{self.id}: User {self.requester_id} -> User {self.receiver_id} [{self.status}]"

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "requester_id": self.requester_id,
            "receiver_id": self.receiver_id,
            "offered_skill_id": self.offered_skill_id,
            "requested_skill_id": self.requested_skill_id,
            "status": self.status,
            "message": self.message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
