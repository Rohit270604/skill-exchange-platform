from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.session import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=True)
    bio = Column(String(500), nullable=True)
    password_hash = Column(String(255), nullable=False)

    role = Column(String(20), default="user", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_blocked = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    profile = relationship(
        "Profile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
    )

    user_skills = relationship(
        "UserSkill",
        back_populates="user",
        cascade="all, delete-orphan",
    )

    skills_offered = relationship(
        "UserSkill",
        primaryjoin="and_(User.id == foreign(UserSkill.user_id), foreign(UserSkill.skill_type).in_(['offered', 'known']))",
        cascade="all, delete-orphan",
        viewonly=True,
    )
    skills_wanted = relationship(
        "UserSkill",
        primaryjoin="and_(User.id == foreign(UserSkill.user_id), foreign(UserSkill.skill_type) == 'wanted')",
        cascade="all, delete-orphan",
        viewonly=True,
    )

    known_skills = relationship(
        "Skill",
        secondary="user_skills",
        primaryjoin="User.id == foreign(UserSkill.user_id)",
        secondaryjoin="and_(Skill.id == foreign(UserSkill.skill_id), foreign(UserSkill.skill_type).in_(['offered', 'known']))",
        viewonly=True,
    )
    learning_skills = relationship(
        "Skill",
        secondary="user_skills",
        primaryjoin="User.id == foreign(UserSkill.user_id)",
        secondaryjoin="and_(Skill.id == foreign(UserSkill.skill_id), foreign(UserSkill.skill_type) == 'wanted')",
        viewonly=True,
    )
    wanted_skills = relationship(
        "Skill",
        secondary="user_skills",
        primaryjoin="User.id == foreign(UserSkill.user_id)",
        secondaryjoin="and_(Skill.id == foreign(UserSkill.skill_id), foreign(UserSkill.skill_type) == 'wanted')",
        viewonly=True,
    )

    sent_exchanges = relationship(
        "SkillExchange",
        foreign_keys="[SkillExchange.requester_id]",
        back_populates="requester",
        cascade="all, delete-orphan",
    )
    received_exchanges = relationship(
        "SkillExchange",
        foreign_keys="[SkillExchange.receiver_id]",
        back_populates="receiver",
        cascade="all, delete-orphan",
    )

    sent_connections = relationship(
        "ConnectionRequest",
        foreign_keys="[ConnectionRequest.sender_id]",
        back_populates="sender",
        cascade="all, delete-orphan",
    )
    received_connections = relationship(
        "ConnectionRequest",
        foreign_keys="[ConnectionRequest.receiver_id]",
        back_populates="receiver",
        cascade="all, delete-orphan",
    )
    created_learning_sessions = relationship(
        "LearningSession",
        foreign_keys="[LearningSession.created_by]",
        back_populates="creator",
        cascade="all, delete-orphan",
    )

    @property
    def sent_contact_requests(self):
        return self.sent_connections

    @property
    def received_contact_requests(self):
        return self.received_connections

    @property
    def connections(self):
        return list(self.sent_connections) + list(self.received_connections)

    @property
    def accepted_connections(self):
        return [c for c in self.connections if c.status == "accepted"]

    @property
    def pending_incoming_requests(self):
        return [c for c in self.received_connections if c.status == "pending"]

    @property
    def pending_outgoing_requests(self):
        return [c for c in self.sent_connections if c.status == "pending"]

    def can_receive_requests(self) -> bool:
        if not self.is_active:
            return False
        if getattr(self, "is_blocked", False) is True:
            return False
        if getattr(self, "role", None) == "blocked" or getattr(self, "status", None) == "blocked":
            return False
        return True

    def send_connection_request(self, receiver, message: str = None):
        from app.models.connection import ConnectionRequest, ConnectionStatus
        if receiver.id == self.id:
            raise ValueError("A user cannot send a connection request to themselves.")
        if hasattr(receiver, "can_receive_requests") and not receiver.can_receive_requests():
            raise ValueError("Cannot send request: Inactive or blocked users cannot receive connection requests.")

        req = ConnectionRequest(
            sender_id=self.id,
            receiver_id=receiver.id,
            message=message,
            status=ConnectionStatus.PENDING.value,
        )
        self.sent_connections.append(req)
        return req

    @property
    def skills_known(self):
        return self.skills_offered

    @property
    def skills_to_learn(self):
        return self.skills_wanted

    def add_known_skill(self, skill, proficiency_level: str = "Intermediate", notes: str = None):
        from app.models.skill import UserSkill
        user_skill = UserSkill(
            user_id=self.id,
            skill_id=skill.id,
            skill_type="offered",
            proficiency_level=proficiency_level,
            notes=notes,
        )
        self.user_skills.append(user_skill)
        return user_skill

    def add_wanted_skill(self, skill, proficiency_level: str = "Beginner", notes: str = None):
        from app.models.skill import UserSkill
        user_skill = UserSkill(
            user_id=self.id,
            skill_id=skill.id,
            skill_type="wanted",
            proficiency_level=proficiency_level,
            notes=notes,
        )
        self.user_skills.append(user_skill)
        return user_skill

    def __repr__(self) -> str:
        return f"<User id={self.id} name='{self.name}' email='{self.email}' role='{self.role}'>"

    def __str__(self) -> str:
        return f"{self.name} ({self.email})"

    def to_dict(self, include_sensitive: bool = False, include_profile: bool = True) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "bio": self.bio,
            "role": self.role,
            "is_active": self.is_active,
            "is_blocked": self.is_blocked,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_sensitive:
            data["password_hash"] = self.password_hash
        if include_profile and self.profile:
            data["profile"] = self.profile.to_dict()
        return data
