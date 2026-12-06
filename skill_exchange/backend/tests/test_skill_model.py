import pytest
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.user import User
from app.models.skill import Skill, UserSkill, user_skills, DEFAULT_SKILLS, seed_default_skills
from app.auth.security import hash_password


class TestSkillDatabaseModel:
    """Tests for the Skill Module database model according to specifications."""

    def test_skill_table_fields(self, db_session: Session):
        """Skill table must have id, name, category, description, is_active, and created_at."""
        skill = Skill(
            name="TypeScript",
            category="Programming",
            description="Typed superset of JavaScript",
            is_active=True,
        )
        db_session.add(skill)
        db_session.commit()
        db_session.refresh(skill)

        assert skill.id is not None
        assert skill.name == "TypeScript"
        assert skill.category == "Programming"
        assert skill.description == "Typed superset of JavaScript"
        assert skill.is_active is True
        assert isinstance(skill.created_at, datetime)

        # Test to_dict includes all fields
        d = skill.to_dict()
        assert d["id"] == skill.id
        assert d["name"] == "TypeScript"
        assert d["category"] == "Programming"
        assert d["description"] == "Typed superset of JavaScript"
        assert d["is_active"] is True
        assert d["created_at"] is not None

    def test_skill_default_values(self, db_session: Session):
        """is_active defaults to True and category defaults to General."""
        skill = Skill(name="Docker")
        db_session.add(skill)
        db_session.commit()
        db_session.refresh(skill)

        assert skill.is_active is True
        assert skill.category == "General"
        assert skill.description is None

    def test_skill_can_be_deactivated(self, db_session: Session):
        """Skills can have is_active set to False."""
        skill = Skill(name="COBOL", category="Legacy", is_active=False)
        db_session.add(skill)
        db_session.commit()
        db_session.refresh(skill)

        assert skill.is_active is False

    def test_duplicate_skill_name_prevention_exact(self, db_session: Session):
        """Exact duplicate skill names must be prevented by the database unique constraint."""
        s1 = Skill(name="Python", category="Programming")
        db_session.add(s1)
        db_session.commit()

        s2 = Skill(name="Python", category="Data Science")
        db_session.add(s2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_duplicate_skill_name_prevention_case_insensitive(self, db_session: Session):
        """Case-variant duplicate skill names (e.g. 'python' vs 'Python') must be prevented."""
        s1 = Skill(name="PostgreSQL", category="Database")
        db_session.add(s1)
        db_session.commit()

        s2 = Skill(name="postgresql", category="Database")
        db_session.add(s2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_empty_or_whitespace_skill_name_rejected(self):
        """Empty or whitespace-only names must be rejected at validation time."""
        with pytest.raises(ValueError, match="Skill name cannot be empty"):
            Skill(name="")

        with pytest.raises(ValueError, match="Skill name cannot be empty"):
            Skill(name="   ")


class TestSkillRelationshipsAndAssociationTable:
    """Tests for User -> Skills Known and User -> Skills Wanted many-to-many relationships."""

    @pytest.fixture
    def test_user(self, db_session: Session):
        user = User(
            name="Alex Dev",
            email="alex.dev@example.com",
            password_hash=hash_password("Secret123!"),
            role="user",
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
        return user

    @pytest.fixture
    def example_skills(self, db_session: Session):
        """Creates the 5 example skills from the requirement."""
        python = Skill(name="Python", category="Programming", description="Backend programming")
        java = Skill(name="Java", category="Programming", description="Enterprise programming")
        react = Skill(name="React", category="Web Development", description="Frontend UI")
        postgres = Skill(name="PostgreSQL", category="Database", description="Relational DB")
        ml = Skill(name="Machine Learning", category="Artificial Intelligence", description="AI algorithms")

        db_session.add_all([python, java, react, postgres, ml])
        db_session.commit()
        for s in [python, java, react, postgres, ml]:
            db_session.refresh(s)
        return {
            "python": python,
            "java": java,
            "react": react,
            "postgres": postgres,
            "ml": ml,
        }

    def test_association_table_exists(self):
        """Verify user_skills association table is properly registered and has foreign keys."""
        assert user_skills is not None
        assert user_skills.name == "user_skills"
        col_names = [c.name for c in user_skills.columns]
        assert "user_id" in col_names
        assert "skill_id" in col_names
        assert "skill_type" in col_names

    def test_skills_known_and_wanted_many_to_many(self, db_session: Session, test_user, example_skills):
        """
        Verify:
        - Skills known (offered) and skills wanted are stored as relational records.
        - Not stored as comma-separated text.
        - Direct M2M navigation works in both directions.
        """
        python = example_skills["python"]
        postgres = example_skills["postgres"]
        react = example_skills["react"]
        ml = example_skills["ml"]

        # Add Skills Known (Offered)
        us1 = UserSkill(
            user_id=test_user.id,
            skill_id=python.id,
            skill_type="offered",
            proficiency_level="Expert",
            notes="5 years production experience",
        )
        us2 = UserSkill(
            user_id=test_user.id,
            skill_id=postgres.id,
            skill_type="offered",
            proficiency_level="Intermediate",
            notes="Schema design & query tuning",
        )

        # Add Skills Wanted
        us3 = UserSkill(
            user_id=test_user.id,
            skill_id=react.id,
            skill_type="wanted",
            proficiency_level="Beginner",
            notes="Interested in learning React hooks",
        )
        us4 = UserSkill(
            user_id=test_user.id,
            skill_id=ml.id,
            skill_type="wanted",
            proficiency_level="Beginner",
            notes="Want to understand deep learning",
        )

        db_session.add_all([us1, us2, us3, us4])
        db_session.commit()
        db_session.refresh(test_user)

        # 1. User -> Skills Known
        known_skill_names = [s.name for s in test_user.known_skills]
        assert "Python" in known_skill_names
        assert "PostgreSQL" in known_skill_names
        assert "React" not in known_skill_names
        assert "Machine Learning" not in known_skill_names
        assert len(test_user.skills_known) == 2

        # 2. User -> Skills Wanted
        wanted_skill_names = [s.name for s in test_user.wanted_skills]
        assert "React" in wanted_skill_names
        assert "Machine Learning" in wanted_skill_names
        assert "Python" not in wanted_skill_names
        assert "PostgreSQL" not in wanted_skill_names
        assert len(test_user.skills_wanted) == 2

        # 3. Reverse navigation from Skill -> User
        db_session.refresh(python)
        db_session.refresh(react)

        assert test_user in python.users_known
        assert test_user not in python.users_wanted
        assert test_user in react.users_wanted
        assert test_user not in react.users_known

    def test_user_helper_methods_add_skills(self, db_session: Session, test_user, example_skills):
        """Verify user.add_known_skill and user.add_wanted_skill helper methods."""
        java = example_skills["java"]
        ml = example_skills["ml"]

        test_user.add_known_skill(java, proficiency_level="Advanced", notes="Spring Boot")
        test_user.add_wanted_skill(ml, proficiency_level="Beginner", notes="Neural networks")
        db_session.commit()
        db_session.refresh(test_user)

        assert java in test_user.known_skills
        assert ml in test_user.wanted_skills

    def test_duplicate_user_skill_prevented(self, db_session: Session, test_user, example_skills):
        """A user cannot add the same skill twice under the same type (offered/wanted)."""
        python = example_skills["python"]

        us1 = UserSkill(user_id=test_user.id, skill_id=python.id, skill_type="offered")
        db_session.add(us1)
        db_session.commit()

        # Adding same skill as offered again must violate unique constraint
        us2 = UserSkill(user_id=test_user.id, skill_id=python.id, skill_type="offered")
        db_session.add(us2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_cascade_delete_on_user(self, db_session: Session, test_user, example_skills):
        """When a User is deleted, their associated UserSkill entries are cascaded."""
        python = example_skills["python"]
        test_user.add_known_skill(python)
        db_session.commit()

        user_id = test_user.id
        db_session.delete(test_user)
        db_session.commit()

        remaining_user_skills = db_session.query(UserSkill).filter(UserSkill.user_id == user_id).all()
        assert len(remaining_user_skills) == 0

        # Skill catalog entry itself should still exist
        assert db_session.query(Skill).filter(Skill.id == python.id).first() is not None


class TestDefaultSeedSkills:
    """Verify seeding of standard example skills."""

    def test_seed_default_skills(self, db_session: Session):
        """
        Verify the required examples:
        Python → Programming
        Java → Programming
        React → Web Development
        PostgreSQL → Database
        Machine Learning → Artificial Intelligence
        """
        seeded = seed_default_skills(db_session)
        assert len(seeded) == 5

        # Check all 5 exist with exact categories
        expected = {
            "Python": "Programming",
            "Java": "Programming",
            "React": "Web Development",
            "PostgreSQL": "Database",
            "Machine Learning": "Artificial Intelligence",
        }

        all_skills = db_session.query(Skill).all()
        skill_map = {s.name: s.category for s in all_skills}

        for name, category in expected.items():
            assert name in skill_map, f"Expected skill '{name}' to be in database"
            assert skill_map[name] == category, f"Expected '{name}' category to be '{category}'"

        # Calling seed again must be idempotent (no duplicates added)
        second_seed = seed_default_skills(db_session)
        assert len(second_seed) == 0
        assert db_session.query(Skill).count() == 5
