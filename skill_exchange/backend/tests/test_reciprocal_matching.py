"""
Unit and Integration Tests for Reciprocal Skill Exchange Matching
------------------------------------------------------------------
Validates:
1. Two-way (reciprocal) match: Both users teach and learn from each other.
2. One-way match: Candidate can teach user, but user cannot teach candidate.
3. No match: Disjoint skill sets in both directions.
4. Partial match: Partial overlaps in learning and/or teaching directions.
5. All 7 required output keys:
   - teaching_match
   - learning_match
   - reciprocal_match
   - matching_skills
   - similarity_score
   - recommendation_score
   - explanation
6. Database query integration and prioritization of reciprocal matches.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.services.recommendation_service import RecommendationService
from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.auth.security import create_access_token, hash_password

STATIC_HASH = hash_password("ReciprocalSecret123!")


class TestReciprocalMatchingUnit:
    """Unit tests verifying mathematical behavior across match categories."""

    def test_two_way_match_prompt_scenario(self):
        """
        Exact prompt scenario:
        User A:
          Knows: Python, SQL
          Wants: Java, React
        User B:
          Knows: Java, React
          Wants: Python, SQL

        Verification:
        - User A can teach User B (Python, SQL)
        - User B can teach User A (Java, React)
        - reciprocal_match == True
        - similarity_score == 1.0
        - recommendation_score == 100.0
        """
        result = RecommendationService.calculate_reciprocal_match(
            user_a_known=["Python", "SQL"],
            user_a_wanted=["Java", "React"],
            user_b_known=["Java", "React"],
            user_b_wanted=["Python", "SQL"],
            user_b_name="User B",
        )

        # Check all required keys exist
        assert "teaching_match" in result
        assert "learning_match" in result
        assert "reciprocal_match" in result
        assert "matching_skills" in result
        assert "similarity_score" in result
        assert "recommendation_score" in result
        assert "explanation" in result

        # Verify learning match (User A learns Java & React from User B)
        assert result["learning_match"]["count"] == 2
        assert sorted(result["learning_match"]["skills"]) == ["Java", "React"]
        assert result["learning_match"]["score"] == 1.0
        assert result["learning_match"]["percentage"] == 100.0

        # Verify teaching match (User A teaches Python & SQL to User B)
        assert result["teaching_match"]["count"] == 2
        assert sorted(result["teaching_match"]["skills"]) == ["Python", "SQL"]
        assert result["teaching_match"]["score"] == 1.0
        assert result["teaching_match"]["percentage"] == 100.0

        # Verify reciprocal flags and scores
        assert result["reciprocal_match"] is True
        assert result["matching_skills"] == ["Java", "React"]
        assert result["similarity_score"] == 1.0
        assert result["recommendation_score"] == 100.0

        # Verify transparent explanation
        assert "Reciprocal match" in result["explanation"]
        assert "Java and React" in result["explanation"]
        assert "Python and SQL" in result["explanation"]

    def test_one_way_match(self):
        """
        One-way match:
        User A:
          Knows: Python, SQL
          Wants: Java, React
        User B:
          Knows: Java, React
          Wants: Docker (User A cannot teach Docker)

        Verification:
        - Learning match: Java, React (100%)
        - Teaching match: Empty (0%)
        - reciprocal_match == False
        - similarity_score == 0.6 * 1.0 + 0.4 * 0.0 = 0.6
        - recommendation_score == 60.0
        """
        result = RecommendationService.calculate_reciprocal_match(
            user_a_known=["Python", "SQL"],
            user_a_wanted=["Java", "React"],
            user_b_known=["Java", "React"],
            user_b_wanted=["Docker"],
            user_b_name="Alice Mentor",
        )

        assert result["reciprocal_match"] is False
        assert result["learning_match"]["count"] == 2
        assert sorted(result["learning_match"]["skills"]) == ["Java", "React"]
        assert result["learning_match"]["score"] == 1.0

        assert result["teaching_match"]["count"] == 0
        assert result["teaching_match"]["skills"] == []
        assert result["teaching_match"]["score"] == 0.0

        assert result["similarity_score"] == 0.6
        assert result["recommendation_score"] == 60.0
        assert "One-way match" in result["explanation"]

    def test_no_match(self):
        """
        No match scenario:
        User A:
          Knows: Python, SQL
          Wants: Java, React
        User B:
          Knows: Docker
          Wants: Machine Learning

        Verification:
        - Both directions 0
        - reciprocal_match == False
        - similarity_score == 0.0
        - recommendation_score == 0.0
        """
        result = RecommendationService.calculate_reciprocal_match(
            user_a_known=["Python", "SQL"],
            user_a_wanted=["Java", "React"],
            user_b_known=["Docker"],
            user_b_wanted=["Machine Learning"],
            user_b_name="Stranger",
        )

        assert result["reciprocal_match"] is False
        assert result["learning_match"]["count"] == 0
        assert result["learning_match"]["skills"] == []
        assert result["learning_match"]["score"] == 0.0

        assert result["teaching_match"]["count"] == 0
        assert result["teaching_match"]["skills"] == []
        assert result["teaching_match"]["score"] == 0.0

        assert result["similarity_score"] == 0.0
        assert result["recommendation_score"] == 0.0
        assert result["explanation"] == "No matching skills found between your profiles."

    def test_partial_match(self):
        """
        Partial reciprocal match:
        User A:
          Knows: Python, SQL (2 skills)
          Wants: Java, React (2 skills)
        User B:
          Knows: Java, Docker (User A learns Java, but not React) -> s_learn = 1 / (sqrt(2)*sqrt(2)) = 0.5
          Wants: Python (User A teaches Python, but User B doesn't want SQL) -> s_teach = 1 / (sqrt(2)*sqrt(1)) = 0.7071

        Verification:
        - Both directions have > 0 overlap
        - reciprocal_match == True
        - similarity_score == 0.6 * 0.5 + 0.4 * 0.7071 = 0.3 + 0.2828 = 0.5828
        - recommendation_score == 58.28
        """
        result = RecommendationService.calculate_reciprocal_match(
            user_a_known=["Python", "SQL"],
            user_a_wanted=["Java", "React"],
            user_b_known=["Java", "Docker"],
            user_b_wanted=["Python"],
            user_b_name="Bob Partner",
        )

        assert result["reciprocal_match"] is True
        assert result["learning_match"]["count"] == 1
        assert result["learning_match"]["skills"] == ["Java"]
        assert result["learning_match"]["score"] == 0.5
        assert result["learning_match"]["percentage"] == 50.0

        assert result["teaching_match"]["count"] == 1
        assert result["teaching_match"]["skills"] == ["Python"]
        assert result["teaching_match"]["score"] == 0.7071
        assert result["teaching_match"]["percentage"] == 70.71

        assert result["similarity_score"] == 0.5828
        assert result["recommendation_score"] == 58.28
        assert "Reciprocal match" in result["explanation"]
        assert "Java" in result["explanation"]
        assert "Python" in result["explanation"]


# =============================================================================
# 2. Database Integration & Ranking Tests
# =============================================================================

class TestReciprocalMatchingDatabase:
    """Tests verifying database queries and reciprocal ranking behavior."""

    @pytest.fixture
    def catalog_skills(self, db_session: Session):
        skills = {}
        for name in ["Python", "SQL", "Java", "React", "Machine Learning", "Docker"]:
            s = Skill(name=name, category="Tech", is_active=True)
            db_session.add(s)
            skills[name] = s
        db_session.commit()
        for s in skills.values():
            db_session.refresh(s)
        return skills

    def test_database_recommendation_prioritizes_reciprocal_matches(
        self, db_session: Session, catalog_skills
    ):
        """
        When two mentors offer the exact same learning skills:
        - Candidate 1 wants a skill the user teaches (Reciprocal match!)
        - Candidate 2 wants an unrelated skill (One-way match)
        Verify:
        Candidate 1 (reciprocal) is ranked first over Candidate 2!
        """
        user_a = User(name="User A", email="usera@reciprocal.com", password_hash=STATIC_HASH, is_active=True)
        user_b = User(name="User B (Reciprocal)", email="userb@reciprocal.com", password_hash=STATIC_HASH, is_active=True)
        user_c = User(name="User C (One-way)", email="userc@reciprocal.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([user_a, user_b, user_c])
        db_session.commit()

        # User A knows Python & SQL, wants Java & React
        db_session.add(UserSkill(user_id=user_a.id, skill_id=catalog_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=catalog_skills["SQL"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=catalog_skills["Java"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user_a.id, skill_id=catalog_skills["React"].id, skill_type="wanted"))

        # User B knows Java & React, wants Python & SQL (Full Reciprocal Partner)
        db_session.add(UserSkill(user_id=user_b.id, skill_id=catalog_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=catalog_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=catalog_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user_b.id, skill_id=catalog_skills["SQL"].id, skill_type="wanted"))

        # User C knows Java & React, but wants Docker (One-way Partner)
        db_session.add(UserSkill(user_id=user_c.id, skill_id=catalog_skills["Java"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_c.id, skill_id=catalog_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=user_c.id, skill_id=catalog_skills["Docker"].id, skill_type="wanted"))

        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=user_a.id)

        assert len(recs) == 2

        # User B must be ranked #1
        assert recs[0]["id"] == user_b.id
        assert recs[0]["reciprocal_match"] is True
        assert recs[0]["similarity_score"] == 1.0
        assert recs[0]["recommendation_score"] == 100.0
        assert sorted(recs[0]["teaching_match"]["skills"]) == ["Python", "SQL"]
        assert sorted(recs[0]["learning_match"]["skills"]) == ["Java", "React"]

        # User C is ranked #2
        assert recs[1]["id"] == user_c.id
        assert recs[1]["reciprocal_match"] is False
        assert recs[1]["similarity_score"] == 0.6
        assert recs[1]["recommendation_score"] == 60.0
        assert recs[1]["teaching_match"]["skills"] == []

    def test_api_endpoint_delivers_reciprocal_fields(
        self, client: TestClient, db_session: Session, catalog_skills
    ):
        """Verify GET /api/recommendations JSON payload contains all reciprocal fields."""
        u1 = User(name="User 1", email="u1.api@recip.com", password_hash=STATIC_HASH, is_active=True)
        u2 = User(name="User 2", email="u2.api@recip.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([u1, u2])
        db_session.commit()

        # u1 knows Python, wants React
        db_session.add(UserSkill(user_id=u1.id, skill_id=catalog_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=u1.id, skill_id=catalog_skills["React"].id, skill_type="wanted"))

        # u2 knows React, wants Python
        db_session.add(UserSkill(user_id=u2.id, skill_id=catalog_skills["React"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=u2.id, skill_id=catalog_skills["Python"].id, skill_type="wanted"))

        db_session.commit()

        token = create_access_token(data={"sub": str(u1.id), "user_id": u1.id, "role": u1.role})
        headers = {"Authorization": f"Bearer {token}"}

        res = client.get("/api/recommendations", headers=headers)
        assert res.status_code == 200
        items = res.json()
        assert len(items) >= 1
        top_match = items[0]

        assert "teaching_match" in top_match
        assert "learning_match" in top_match
        assert "reciprocal_match" in top_match
        assert "matching_skills" in top_match
        assert "similarity_score" in top_match
        assert "recommendation_score" in top_match
        assert "explanation" in top_match

        assert top_match["reciprocal_match"] is True
        assert top_match["teaching_match"]["skills"] == ["Python"]
        assert top_match["learning_match"]["skills"] == ["React"]
        assert top_match["similarity_score"] == 1.0
        assert top_match["recommendation_score"] == 100.0

