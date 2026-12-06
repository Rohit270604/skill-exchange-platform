from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.session import Base


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )

    bio = Column(Text, nullable=True)
    profile_photo_url = Column(String(500), nullable=True)
    experience_level = Column(String(50), nullable=True)
    location = Column(String(100), nullable=True)
    learning_goals = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    user = relationship("User", back_populates="profile")

    @property
    def skills_offered(self):
        return self.user.skills_offered if self.user else []

    @property
    def skills_wanted(self):
        return self.user.skills_wanted if self.user else []

    @property
    def skills_known(self):
        return self.user.skills_known if self.user else []

    @property
    def known_skills(self):
        return self.user.known_skills if self.user else []

    @property
    def learning_skills(self):
        return self.user.learning_skills if self.user else []

    @property
    def wanted_skills(self):
        return self.user.wanted_skills if self.user else []

    def __repr__(self) -> str:
        return f"<Profile id={self.id} user_id={self.user_id} experience_level='{self.experience_level}'>"

    def __str__(self) -> str:
        return f"Profile of User #{self.user_id}"

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "bio": self.bio,
            "profile_photo_url": self.profile_photo_url,
            "experience_level": self.experience_level,
            "location": self.location,
            "learning_goals": self.learning_goals,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
