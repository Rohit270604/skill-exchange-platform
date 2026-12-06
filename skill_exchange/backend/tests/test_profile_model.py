import pytest
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.models.user import User
from app.models.profile import Profile
from app.models.skill import Skill, UserSkill
from app.models.exchange import SkillExchange
from app.auth.security import hash_password


class TestProfileModel:

    def test_create_user_with_profile(self, db_session: Session):
        user = User(
            name="John Doe",
            email="john.profile@example.com",
            phone="+1234567890",
            password_hash=hash_password("Password123!"),
            role="user",
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        profile = Profile(
            user_id=user.id,
            bio="Full Stack Developer passionate about mentoring.",
            profile_photo_url="https://images.example.com/avatar1.png",
            experience_level="Intermediate",
            location="San Francisco, CA",
            learning_goals="Master Rust and Advanced Kubernetes orchestration.",
        )
        db_session.add(profile)
        db_session.commit()
        db_session.refresh(profile)
        db_session.refresh(user)

        # Verify profile fields
        assert profile.id is not None
        assert profile.user_id == user.id
        assert profile.bio == "Full Stack Developer passionate about mentoring."
        assert profile.profile_photo_url == "https://images.example.com/avatar1.png"
        assert profile.experience_level == "Intermediate"
        assert profile.location == "San Francisco, CA"
        assert profile.learning_goals == "Master Rust and Advanced Kubernetes orchestration."
        assert profile.created_at is not None
        assert profile.updated_at is not None

        # Verify 1-to-1 bidirectional relationship
        assert user.profile is not None
        assert user.profile.id == profile.id
        assert profile.user.id == user.id
        assert profile.user.email == "john.profile@example.com"

        # Verify string and representation methods
        assert "<Profile id=" in repr(profile)
        assert f"User #{user.id}" in str(profile)

        # Verify to_dict serialization
        profile_dict = profile.to_dict()
        assert profile_dict["user_id"] == user.id
        assert profile_dict["bio"] == profile.bio
        assert profile_dict["location"] == "San Francisco, CA"
        assert profile_dict["experience_level"] == "Intermediate"
        assert profile_dict["learning_goals"] == profile.learning_goals
        assert profile_dict["created_at"] is not None

        user_dict = user.to_dict()
        assert "profile" in user_dict
        assert user_dict["profile"]["id"] == profile.id

    def test_profile_one_to_one_uniqueness(self, db_session: Session):
        user = User(
            name="Solo User",
            email="solo@example.com",
            password_hash=hash_password("Password123!"),
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        profile1 = Profile(
            user_id=user.id,
            bio="First profile",
            experience_level="Beginner",
        )
        db_session.add(profile1)
        db_session.commit()

        # Attempting to create a second profile for the same user must fail unique constraint
        profile2 = Profile(
            user_id=user.id,
            bio="Second profile attempting to duplicate user",
            experience_level="Expert",
        )
        db_session.add(profile2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_profile_cascade_deletion(self, db_session: Session):
        user = User(
            name="Temporary User",
            email="temp.delete@example.com",
            password_hash=hash_password("Password123!"),
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        profile = Profile(
            user_id=user.id,
            bio="Will be deleted when user is deleted",
            location="Remote",
        )
        db_session.add(profile)
        db_session.commit()
        profile_id = profile.id

        # Delete user
        db_session.delete(user)
        db_session.commit()

        # Profile should be deleted by cascade
        found_profile = db_session.query(Profile).filter(Profile.id == profile_id).first()
        assert found_profile is None

    def test_user_skills_relationships_offered_and_wanted(self, db_session: Session):
        user = User(
            name="Multi Skilled User",
            email="skilled@example.com",
            password_hash=hash_password("Password123!"),
        )
        db_session.add(user)
        db_session.commit()

        profile = Profile(
            user_id=user.id,
            bio="Teacher and learner",
            experience_level="Advanced",
            learning_goals="Learn mobile development",
        )
        db_session.add(profile)

        # Create skills in catalog
        skill_python = Skill(name="Python Programming", category="Programming & Tech")
        skill_flutter = Skill(name="Flutter Development", category="Mobile & App")
        skill_design = Skill(name="UI/UX Design", category="Design & Creative")
        db_session.add_all([skill_python, skill_flutter, skill_design])
        db_session.commit()

        # Add skills they know (offered)
        user_skill_know = UserSkill(
            user_id=user.id,
            skill_id=skill_python.id,
            skill_type="offered",
            proficiency_level="Expert",
            notes="7 years backend experience",
        )
        user_skill_know2 = UserSkill(
            user_id=user.id,
            skill_id=skill_design.id,
            skill_type="offered",
            proficiency_level="Intermediate",
            notes="Figma UI kits",
        )

        # Add skills they want to learn (wanted)
        user_skill_learn = UserSkill(
            user_id=user.id,
            skill_id=skill_flutter.id,
            skill_type="wanted",
            proficiency_level="Beginner",
            notes="Building cross-platform iOS & Android apps",
        )

        db_session.add_all([user_skill_know, user_skill_know2, user_skill_learn])
        db_session.commit()

        # Refresh user and profile
        db_session.refresh(user)
        db_session.refresh(profile)

        # 1. Check all user_skills relationship
        assert len(user.user_skills) == 3

        # 2. Check skills they know (offered)
        offered_skill_ids = [us.skill_id for us in user.skills_offered]
        assert skill_python.id in offered_skill_ids
        assert skill_design.id in offered_skill_ids
        assert skill_flutter.id not in offered_skill_ids
        assert len(user.skills_known) == 2

        # 3. Check skills they want to learn (wanted)
        wanted_skill_ids = [us.skill_id for us in user.skills_wanted]
        assert skill_flutter.id in wanted_skill_ids
        assert skill_python.id not in wanted_skill_ids
        assert len(user.skills_to_learn) == 1

        # 4. Check direct Skill catalog relationships
        known_names = [s.name for s in user.known_skills]
        assert "Python Programming" in known_names
        assert "UI/UX Design" in known_names
        assert "Flutter Development" not in known_names

        learning_names = [s.name for s in user.learning_skills]
        assert "Flutter Development" in learning_names
        assert "Python Programming" not in learning_names

        # 5. Check Profile skill properties delegation
        assert len(profile.skills_offered) == 2
        assert len(profile.skills_wanted) == 1
        assert "Python Programming" in [s.name for s in profile.known_skills]
        assert "Flutter Development" in [s.name for s in profile.learning_skills]

    def test_user_skill_unique_constraint(self, db_session: Session):
        user = User(
            name="Constraint Tester",
            email="constraint@example.com",
            password_hash=hash_password("Password123!"),
        )
        skill = Skill(name="Docker & Containers", category="DevOps")
        db_session.add_all([user, skill])
        db_session.commit()

        us1 = UserSkill(
            user_id=user.id,
            skill_id=skill.id,
            skill_type="offered",
            proficiency_level="Advanced",
        )
        db_session.add(us1)
        db_session.commit()

        # Duplicate entry for same user, skill, and skill_type should fail unique constraint
        us2 = UserSkill(
            user_id=user.id,
            skill_id=skill.id,
            skill_type="offered",
            proficiency_level="Beginner",
        )
        db_session.add(us2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_user_skill_check_constraint(self, db_session: Session):
        user = User(
            name="Check Tester",
            email="check@example.com",
            password_hash=hash_password("Password123!"),
        )
        skill = Skill(name="PostgreSQL", category="Database")
        db_session.add_all([user, skill])
        db_session.commit()

        # Invalid skill_type outside 'offered' or 'wanted'
        invalid_us = UserSkill(
            user_id=user.id,
            skill_id=skill.id,
            skill_type="invalid_type",
        )
        db_session.add(invalid_us)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()

    def test_exchange_relationships(self, db_session: Session):
        user_alice = User(
            name="Alice",
            email="alice.ex@example.com",
            password_hash=hash_password("Password123!"),
        )
        user_bob = User(
            name="Bob",
            email="bob.ex@example.com",
            password_hash=hash_password("Password123!"),
        )
        skill1 = Skill(name="Guitar", category="Music")
        skill2 = Skill(name="Piano", category="Music")
        db_session.add_all([user_alice, user_bob, skill1, skill2])
        db_session.commit()

        exchange = SkillExchange(
            requester_id=user_alice.id,
            receiver_id=user_bob.id,
            offered_skill_id=skill1.id,
            requested_skill_id=skill2.id,
            message="Let's swap guitar for piano!",
            status="pending",
        )
        db_session.add(exchange)
        db_session.commit()
        db_session.refresh(exchange)
        db_session.refresh(user_alice)
        db_session.refresh(user_bob)

        # Check relationships
        assert exchange.requester.id == user_alice.id
        assert exchange.receiver.id == user_bob.id
        assert exchange.offered_skill.name == "Guitar"
        assert exchange.requested_skill.name == "Piano"

        assert len(user_alice.sent_exchanges) == 1
        assert user_alice.sent_exchanges[0].id == exchange.id
        assert len(user_bob.received_exchanges) == 1
        assert user_bob.received_exchanges[0].id == exchange.id
