"""
Test Suite for the 14-Step Integrated ML Recommendation Pipeline
---------------------------------------------------------------
Validates the end-to-end execution of the recommendation pipeline:
1. Get current user
2. Get current user's known skills
3. Get current user's wanted skills
4. Find candidate users
5. Remove current user (no self-recommendations)
6. Remove blocked/inactive users
7. Generate skill features (binary feature vectors)
8. Calculate skill overlap in both directions
9. Calculate cosine similarity via scikit-learn
10. Calculate reciprocal matching where possible
11. Generate final recommendation score
12. Rank candidates (prioritizing reciprocal partners)
13. Return top recommendations with limit/pagination
14. Generate human-readable explainable reasons

Verifies output schema:
- user_id / id
- name
- profile_information / profile
- matching_skills
- learning_match
- teaching_match
- similarity_score
- final_recommendation_score
- explanation
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.services.recommendation_service import RecommendationService
from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.profile import Profile
from app.auth.security import create_access_token, hash_password

STATIC_HASH = hash_password("PipelineSecret123!")


@pytest.fixture
def pipeline_skills(db_session: Session):
    """Seed the 6 canonical reference skills."""
    skills = {}
    for name, cat in [
        ("Python", "Programming"),
        ("SQL", "Database"),
        ("Java", "Programming"),
        ("React", "Web Development"),
        ("Machine Learning", "AI"),
        ("Docker", "DevOps"),
    ]:
        s = Skill(name=name, category=cat, is_active=True)
        db_session.add(s)
        skills[name] = s
    db_session.commit()
    for s in skills.values():
        db_session.refresh(s)
    return skills


class TestIntegratedMLRecommendationPipeline:
    """End-to-end pipeline verification tests."""

    def test_complete_14_step_pipeline_exact_prompt_scenario(
        self, db_session: Session, pipeline_skills
    ):
        """
        Verify the exact scenario from user specification:
        User A:
          Knows: Python, SQL
          Wants: Java, React
        Candidate B (Two-Way Partner):
          Knows: Java, React
          Wants: Python, SQL
        Candidate C (One-Way Partner):
          Knows: Java, React
          Wants: Docker
        Candidate D (Self):
          User A himself (should be filtered out)
        Candidate E (Inactive):
          Knows: Java, React; Wants: Python; is_active=False (filtered out)
        Candidate F (Blocked):
          Knows: Java, React; Wants: Python; is_blocked=True (filtered out)
        Candidate G (Disjoint):
          Knows: Docker; Wants: ML (no learning match, filtered out)
        """
        # 1. Create User A (Current User)
        user_a = User(name="User A (Learner)", email="user.a@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        # 2. Create Candidate B (Reciprocal Partner)
        user_b = User(name="User B (Reciprocal)", email="user.b@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        # 3. Create Candidate C (One-way Partner)
        user_c = User(name="User C (One-way)", email="user.c@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        # 4. Inactive Candidate
        user_e = User(name="Inactive User", email="user.e@pipeline.com", password_hash=STATIC_HASH, is_active=False)
        # 5. Blocked Candidate
        user_f = User(name="Blocked User", email="user.f@pipeline.com", password_hash=STATIC_HASH, is_active=True, is_blocked=True)
        # 6. Disjoint Candidate
        user_g = User(name="Disjoint User", email="user.g@pipeline.com", password_hash=STATIC_HASH, is_active=True)

        db_session.add_all([user_a, user_b, user_c, user_e, user_f, user_g])
        db_session.commit()

        # Add profile for User B
        prof_b = Profile(user_id=user_b.id, bio="Senior Full-Stack Engineer", location="Bangalore, India", experience_level="Expert")
        db_session.add(prof_b)

        # User A: Knows [Python, SQL], Wants [Java, React]
        db_session.add(UserSkill(user_id=user_a.id, skill_id=pipeline_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=pipeline_skills["SQL"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=pipeline_skills["Java"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=pipeline_skills["React"].id, skill_type="wanted"))

        # User B: Knows [Java, React], Wants [Python, SQL]
        db_session.add(UserSkill(user_id=user_b.id, skill_id=pipeline_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=pipeline_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=pipeline_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=pipeline_skills["SQL"].id, skill_type="wanted"))

        # User C: Knows [Java, React], Wants [Docker]
        db_session.add(UserSkill(user_id=user_c.id, skill_id=pipeline_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_c.id, skill_id=pipeline_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_c.id, skill_id=pipeline_skills["Docker"].id, skill_type="wanted"))

        # Inactive User E: Knows [Java, React], Wants [Python]
        db_session.add(UserSkill(user_id=user_e.id, skill_id=pipeline_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_e.id, skill_id=pipeline_skills["Python"].id, skill_type="wanted"))

        # Blocked User F: Knows [Java, React], Wants [Python]
        db_session.add(UserSkill(user_id=user_f.id, skill_id=pipeline_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_f.id, skill_id=pipeline_skills["Python"].id, skill_type="wanted"))

        # Disjoint User G: Knows [Docker], Wants [Machine Learning]
        db_session.add(UserSkill(user_id=user_g.id, skill_id=pipeline_skills["Docker"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_g.id, skill_id=pipeline_skills["Machine Learning"].id, skill_type="wanted"))

        db_session.commit()

        # Run pipeline
        recommendations = RecommendationService.get_recommendations(
            db=db_session,
            current_user_id=user_a.id,
            limit=10,
        )

        # Assert only valid candidates appear (User B and User C)
        assert len(recommendations) == 2
        cand_ids = [r["user_id"] for r in recommendations]
        assert user_a.id not in cand_ids  # Rule 5: Excludes self
        assert user_e.id not in cand_ids  # Rule 6: Excludes inactive
        assert user_f.id not in cand_ids  # Rule 6: Excludes blocked
        assert user_g.id not in cand_ids  # Excludes non-matching

        # Top candidate must be User B (Reciprocal match!)
        top = recommendations[0]
        assert top["user_id"] == user_b.id
        assert top["id"] == user_b.id
        assert top["name"] == "User B (Reciprocal)"

        # Check required fields
        assert "profile_information" in top
        assert top["profile_information"]["bio"] == "Senior Full-Stack Engineer"
        assert top["matching_skills"] == ["Java", "React"]

        # Check learning match
        assert top["learning_match"]["skills"] == ["Java", "React"]
        assert top["learning_match"]["count"] == 2
        assert top["learning_match"]["score"] == 1.0

        # Check teaching match
        assert top["teaching_match"]["skills"] == ["Python", "SQL"]
        assert top["teaching_match"]["count"] == 2
        assert top["teaching_match"]["score"] == 1.0

        # Check reciprocal scores
        assert top["reciprocal_match"] is True
        assert top["similarity_score"] == 1.0
        assert top["final_recommendation_score"] == 100.0
        assert top["recommendation_score"] == 100.0

        # Check explanation contains exact prompt example wording
        assert "This user knows Java and React, which you want to learn." in top["explanation"]
        assert "You also know Python and SQL, which this user wants to learn." in top["explanation"]

        # Second candidate: User C (One-way match)
        second = recommendations[1]
        assert second["user_id"] == user_c.id
        assert second["reciprocal_match"] is False
        assert second["similarity_score"] == 0.6
        assert second["final_recommendation_score"] == 60.0
        assert second["teaching_match"]["skills"] == []
        assert "One-way match: This user knows Java and React, which you want to learn." in second["explanation"]

    def test_pipeline_with_no_wanted_skills_returns_empty(self, db_session: Session, pipeline_skills):
        """Pipeline safely short-circuits when current user has not configured learning goals."""
        user = User(name="No Wanted", email="no.wanted@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        other = User(name="Other User", email="other@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([user, other])
        db_session.commit()

        # Other user offers Python, but current user wants nothing
        db_session.add(UserSkill(user_id=other.id, skill_id=pipeline_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=user.id)
        assert recs == []

    def test_pipeline_with_no_known_skills_receives_one_way_recommendations(
        self, db_session: Session, pipeline_skills
    ):
        """A new user who wants skills but has not added known skills can still receive recommendations."""
        new_learner = User(name="New Learner", email="new.learner@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        mentor = User(name="Expert Mentor", email="expert.mentor@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([new_learner, mentor])
        db_session.commit()

        # Learner wants Python, mentor offers Python
        db_session.add(UserSkill(user_id=new_learner.id, skill_id=pipeline_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=mentor.id, skill_id=pipeline_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=new_learner.id)
        assert len(recs) == 1
        assert recs[0]["user_id"] == mentor.id
        assert recs[0]["reciprocal_match"] is False
        assert recs[0]["matching_skills"] == ["Python"]
        assert recs[0]["teaching_match"]["skills"] == []
        assert "One-way match: This user knows Python, which you want to learn." in recs[0]["explanation"]

    def test_pipeline_http_endpoint_contract(
        self, client: TestClient, db_session: Session, pipeline_skills
    ):
        """HTTP GET /api/recommendations delivers the complete schema contract."""
        u1 = User(name="HTTP User 1", email="http1@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        u2 = User(name="HTTP User 2", email="http2@pipeline.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([u1, u2])
        db_session.commit()

        # Complementary skills: u1 wants React, offers Python; u2 offers React, wants Python
        db_session.add(UserSkill(user_id=u1.id, skill_id=pipeline_skills["React"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=u1.id, skill_id=pipeline_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=u2.id, skill_id=pipeline_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=u2.id, skill_id=pipeline_skills["Python"].id, skill_type="wanted"))
        db_session.commit()

        token = create_access_token(data={"sub": str(u1.id), "user_id": u1.id, "role": u1.role})
        headers = {"Authorization": f"Bearer {token}"}

        res = client.get("/api/recommendations", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert len(data) >= 1
        top = data[0]

        # Verify all output fields
        required_keys = [
            "id",
            "user_id",
            "name",
            "profile_information",
            "matching_skills",
            "learning_match",
            "teaching_match",
            "similarity_score",
            "final_recommendation_score",
            "recommendation_score",
            "explanation",
        ]
        for key in required_keys:
            assert key in top, f"Key '{key}' missing from recommendation item"

        assert top["reciprocal_match"] is True
        assert top["final_recommendation_score"] == 100.0
        assert "This user knows React, which you want to learn." in top["explanation"]
        assert "You also know Python, which this user wants to learn." in top["explanation"]

