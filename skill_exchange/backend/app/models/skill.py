from typing import List, Optional
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
    Index,
)
from sqlalchemy.orm import relationship, validates
from sqlalchemy.sql import func, expression
from app.database.session import Base


class Skill(Base):
    __tablename__ = "skills"
    __table_args__ = (
        Index("uq_skills_name_lower", func.lower(Column("name")), unique=True),
    )

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), unique=True, index=True, nullable=False)
    category = Column(String(100), default="General", nullable=False, index=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True, server_default=expression.true(), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    def __init__(self, **kwargs):
        kwargs.setdefault("is_active", True)
        if not kwargs.get("category"):
            kwargs["category"] = "General"
        super().__init__(**kwargs)

    @validates("name")
    def validate_name(self, key, value):
        if not value or not str(value).strip():
            raise ValueError("Skill name cannot be empty")
        return str(value).strip()

    user_skills = relationship(
        "UserSkill",
        back_populates="skill",
        cascade="all, delete-orphan",
    )

    users_known = relationship(
        "User",
        secondary="user_skills",
        primaryjoin="Skill.id == foreign(UserSkill.skill_id)",
        secondaryjoin="and_(User.id == foreign(UserSkill.user_id), foreign(UserSkill.skill_type).in_(['offered', 'known']))",
        viewonly=True,
    )
    users_wanted = relationship(
        "User",
        secondary="user_skills",
        primaryjoin="Skill.id == foreign(UserSkill.skill_id)",
        secondaryjoin="and_(User.id == foreign(UserSkill.user_id), foreign(UserSkill.skill_type) == 'wanted')",
        viewonly=True,
    )
    users = relationship(
        "User",
        secondary="user_skills",
        primaryjoin="Skill.id == foreign(UserSkill.skill_id)",
        secondaryjoin="User.id == foreign(UserSkill.user_id)",
        viewonly=True,
    )

    def __repr__(self) -> str:
        return f"<Skill id={self.id} name='{self.name}' category='{self.category}' is_active={self.is_active}>"

    def __str__(self) -> str:
        return f"{self.name} [{self.category}]"

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "category": self.category,
            "description": self.description,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class UserSkill(Base):
    __tablename__ = "user_skills"
    __table_args__ = (
        UniqueConstraint("user_id", "skill_id", "skill_type", name="uq_user_skill_type"),
        CheckConstraint("skill_type IN ('offered', 'wanted', 'known')", name="ck_user_skill_type"),
    )

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True)
    skill_type = Column(String(20), nullable=False, default="offered")
    proficiency_level = Column(String(30), default="Intermediate")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="user_skills")
    skill = relationship("Skill", back_populates="user_skills")

    def __repr__(self) -> str:
        return f"<UserSkill id={self.id} user_id={self.user_id} skill_id={self.skill_id} type='{self.skill_type}'>"

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "skill_id": self.skill_id,
            "skill_type": self.skill_type,
            "proficiency_level": self.proficiency_level,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


user_skills = UserSkill.__table__

DEFAULT_SKILLS = [
    {
        "name": "Python",
        "category": "Programming",
        "description": "High-level programming language for backend development and data science.",
        "is_active": True,
    },
    {
        "name": "Java",
        "category": "Programming",
        "description": "Object-oriented language widely used for enterprise systems and Android apps.",
        "is_active": True,
    },
    {
        "name": "React",
        "category": "Web Development",
        "description": "Component-based frontend library for building modern user interfaces.",
        "is_active": True,
    },
    {
        "name": "PostgreSQL",
        "category": "Database",
        "description": "Powerful open-source object-relational database system.",
        "is_active": True,
    },
    {
        "name": "Machine Learning",
        "category": "Artificial Intelligence",
        "description": "Algorithms and statistical models that learn patterns directly from data.",
        "is_active": True,
    },
]


def seed_default_skills(db) -> List[Skill]:
    created = []
    for item in DEFAULT_SKILLS:
        clean_name = item["name"].strip()
        existing = (
            db.query(Skill)
            .filter(func.lower(Skill.name) == clean_name.lower())
            .first()
        )
        if not existing:
            skill = Skill(
                name=clean_name,
                category=item["category"],
                description=item["description"],
                is_active=item["is_active"],
            )
            db.add(skill)
            created.append(skill)
    if created:
        db.commit()
        for s in created:
            db.refresh(s)
    return created
