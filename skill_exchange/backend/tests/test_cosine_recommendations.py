"""
Unit and Integration Tests for Cosine Similarity Recommendation System
----------------------------------------------------------------------
Validates:
1. Vector generation for wanted vs. known skills.
2. Cosine similarity calculation using scikit-learn.
3. Scores strictly bounded between 0.0 and 1.0.
4. Percentage conversions (e.g., 66.67%).
5. Explicit, separate identification of matching skills for explainability.
6. Exclusion of the current user (no self-recommendations).
7. Exclusion of inactive and blocked users.
8. Exact prompt scenario:
   Current user wants: Python, SQL, ML
   Other user knows: Python, SQL, Java
   Similarity: 2 / 3 = 0.6667 (66.67%)
   Matching skills: ["Python", "SQL"]
"""

import pytest
import numpy as np
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.services.recommendation_service import RecommendationService
from app.services.feature_service import FeatureService
from app.ml.vocabulary import SkillVocabulary
from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.auth.security import create_access_token, hash_password

STATIC_HASH = hash_password("TestSecret123!")


# =============================================================================
# 1. Direct Unit Tests with Known Example Vectors
# =============================================================================

class TestCosineSimilarityUnit:
    """Unit tests for the mathematical properties of cosine similarity."""

    def test_exact_prompt_scenario(self):
        """
        Exact test from prompt requirements:
        Current user wants: Python, SQL, ML
        Other user knows: Python, SQL, Java

        Vocabulary: [Python, Java, SQL, React, Machine Learning, Docker]
        Current wanted vector: [1, 0, 1, 0, 1, 0]  (norm = sqrt(3))
        Other known vector:    [1, 1, 1, 0, 0, 0]  (norm = sqrt(3))

        Dot product: 1*1 + 0*1 + 1*1 + 0*0 + 1*0 + 0*0 = 2
        Cosine similarity: 2 / (sqrt(3) * sqrt(3)) = 2 / 3 = 0.6667
        Percentage: 66.67%
        Matching skills: ["Python", "SQL"]
        """
        # 1. Compare via compare_user_skills_cosine helper
        result = RecommendationService.compare_user_skills_cosine(
            current_user_wanted_skills=["Python", "SQL", "ML"],
            other_user_known_skills=["Python", "SQL", "Java"],
        )

        assert result["wanted_vector"] == [1, 0, 1, 0, 1, 0]
        assert result["known_vector"] == [1, 1, 1, 0, 0, 0]
        assert result["cosine_similarity"] == 0.6667
        assert result["cosine_similarity_percentage"] == 66.67
        assert sorted(result["matching_skills"]) == ["Python", "SQL"]
        assert result["matching_skills_count"] == 2

        # 2. Compare directly via calculate_cosine_similarity
        wanted_vec = np.array([1, 0, 1, 0, 1, 0])
        known_vec = np.array([1, 1, 1, 0, 0, 0])
        sim = RecommendationService.calculate_cosine_similarity(wanted_vec, known_vec)
        pct = RecommendationService.calculate_cosine_percentage(sim)

        assert sim == 0.6667
        assert pct == 66.67
        assert 0.0 <= sim <= 1.0

    def test_identical_vectors_produce_perfect_similarity(self):
        """Identical skill sets must have cosine similarity = 1.0 (100%)."""
        wanted_vec = [1, 0, 1, 1, 0, 0]
        known_vec = [1, 0, 1, 1, 0, 0]

        sim = RecommendationService.calculate_cosine_similarity(wanted_vec, known_vec)
        pct = RecommendationService.calculate_cosine_percentage(sim)

        assert sim == 1.0
        assert pct == 100.0

    def test_orthogonal_vectors_produce_zero_similarity(self):
        """Completely disjoint skill sets must have cosine similarity = 0.0 (0.0%)."""
        wanted_vec = [1, 0, 1, 0, 0, 0]  # Python, SQL
        known_vec = [0, 1, 0, 1, 0, 0]   # Java, React

        sim = RecommendationService.calculate_cosine_similarity(wanted_vec, known_vec)
        pct = RecommendationService.calculate_cosine_percentage(sim)

        assert sim == 0.0
        assert pct == 0.0

        result = RecommendationService.compare_user_skills_cosine(
            current_user_wanted_skills=["Python", "SQL"],
            other_user_known_skills=["Java", "React"],
        )
        assert result["cosine_similarity"] == 0.0
        assert result["cosine_similarity_percentage"] == 0.0
        assert result["matching_skills"] == []

    def test_empty_or_zero_vectors_produce_zero_similarity(self):
        """If user has no wanted skills or candidate has no known skills, similarity is 0.0."""
        zero_vec = [0, 0, 0, 0, 0, 0]
        full_vec = [1, 1, 1, 1, 1, 1]

        assert RecommendationService.calculate_cosine_similarity(zero_vec, full_vec) == 0.0
        assert RecommendationService.calculate_cosine_similarity(full_vec, zero_vec) == 0.0
        assert RecommendationService.calculate_cosine_similarity(zero_vec, zero_vec) == 0.0

    def test_asymmetric_skill_vector_magnitudes(self):
        """
        When Candidate knows 4 skills and User wants 1 skill (which candidate knows):
        Wanted: [1, 0, 0, 0, 0, 0] (norm = 1)
        Known:  [1, 1, 1, 1, 0, 0] (norm = 2)
        Dot product: 1
        Cosine similarity: 1 / (1 * 2) = 0.5 (50.0%)
        Matching skills: ["Python"]
        """
        wanted = [1, 0, 0, 0, 0, 0]
        known = [1, 1, 1, 1, 0, 0]

        sim = RecommendationService.calculate_cosine_similarity(wanted, known)
        assert sim == 0.5
        assert RecommendationService.calculate_cosine_percentage(sim) == 50.0


# =============================================================================
# 2. Database Integration & Recommendation Filters
# =============================================================================

class TestCosineRecommendationsDatabase:
    """Tests checking recommendations generated from live database queries."""

    @pytest.fixture
    def test_skills(self, db_session: Session):
        skills = {}
        for name, cat in [
            ("Python", "Programming"),
            ("SQL", "Database"),
            ("Machine Learning", "AI"),
            ("Java", "Programming"),
            ("React", "Web"),
            ("Docker", "DevOps"),
        ]:
            s = Skill(name=name, category=cat, is_active=True)
            db_session.add(s)
            skills[name] = s
        db_session.commit()
        for s in skills.values():
            db_session.refresh(s)
        return skills

    def test_recommendation_includes_cosine_similarity_and_matching_skills(
        self, db_session: Session, test_skills
    ):
        """
        Current user wants: Python, SQL, Machine Learning
        Candidate A knows: Python, SQL, Java
        Verify:
        - Candidate A is recommended
        - cosine_similarity == 0.6667
        - cosine_similarity_percentage == 66.67
        - matching_skills == ["Python", "SQL"]
        """
        learner = User(name="Learner User", email="learner.cosine@test.com", password_hash=STATIC_HASH, is_active=True)
        cand_a = User(name="Candidate Alpha", email="cand.alpha@test.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([learner, cand_a])
        db_session.commit()

        # Learner wants: Python, SQL, Machine Learning
        for sname in ["Python", "SQL", "Machine Learning"]:
            db_session.add(UserSkill(user_id=learner.id, skill_id=test_skills[sname].id, skill_type="wanted"))

        # Candidate A knows: Python, SQL, Java
        for sname in ["Python", "SQL", "Java"]:
            db_session.add(UserSkill(user_id=cand_a.id, skill_id=test_skills[sname].id, skill_type="offered"))

        db_session.commit()

        recs = RecommendationService.get_recommendations(db_session, current_user_id=learner.id)
        assert len(recs) == 1
        rec = recs[0]

        assert rec["id"] == cand_a.id
        assert rec["name"] == "Candidate Alpha"
        assert rec["matching_skills"] == ["Python", "SQL"]
        assert rec["matching_skills_count"] == 2
        assert rec["cosine_similarity"] == 0.6667
        assert rec["cosine_similarity_percentage"] == 66.67
        assert 0.0 <= rec["cosine_similarity"] <= 1.0

    def test_do_not_recommend_current_user(self, db_session: Session, test_skills):
        """Current user must never appear in their own recommendations list."""
        user = User(name="Self User", email="self.user@test.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add(user)
        db_session.commit()

        # User wants Python and also offers Python
        db_session.add(UserSkill(user_id=user.id, skill_id=test_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user.id, skill_id=test_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db_session, current_user_id=user.id)
        for r in recs:
            assert r["id"] != user.id

    def test_ignore_inactive_users(self, db_session: Session, test_skills):
        """Inactive accounts (is_active=False) must never be recommended."""
        learner = User(name="Active Learner", email="active.learner@test.com", password_hash=STATIC_HASH, is_active=True)
        inactive_cand = User(name="Inactive User", email="inactive.cand@test.com", password_hash=STATIC_HASH, is_active=False)
        db_session.add_all([learner, inactive_cand])
        db_session.commit()

        db_session.add(UserSkill(user_id=learner.id, skill_id=test_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=inactive_cand.id, skill_id=test_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db_session, current_user_id=learner.id)
        assert len(recs) == 0

    def test_ignore_blocked_users(self, db_session: Session, test_skills):
        """Blocked accounts (is_blocked=True or role='blocked') must never be recommended."""
        learner = User(name="Good Learner", email="good.learner@test.com", password_hash=STATIC_HASH, is_active=True)
        blocked_user_flag = User(
            name="Blocked User 1", email="blocked.flag@test.com", password_hash=STATIC_HASH, is_active=True, is_blocked=True
        )
        blocked_user_role = User(
            name="Blocked User 2", email="blocked.role@test.com", password_hash=STATIC_HASH, is_active=True, role="blocked"
        )
        db_session.add_all([learner, blocked_user_flag, blocked_user_role])
        db_session.commit()

        db_session.add(UserSkill(user_id=learner.id, skill_id=test_skills["SQL"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=blocked_user_flag.id, skill_id=test_skills["SQL"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=blocked_user_role.id, skill_id=test_skills["SQL"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db_session, current_user_id=learner.id)
        assert len(recs) == 0

    def test_api_endpoint_returns_cosine_similarity(
        self, client: TestClient, db_session: Session, test_skills
    ):
        """The GET /api/recommendations HTTP endpoint returns cosine similarity fields."""
        learner = User(name="API Learner", email="api.learner@test.com", password_hash=STATIC_HASH, is_active=True)
        mentor = User(name="API Mentor", email="api.mentor@test.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([learner, mentor])
        db_session.commit()

        db_session.add(UserSkill(user_id=learner.id, skill_id=test_skills["Docker"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=mentor.id, skill_id=test_skills["Docker"].id, skill_type="offered"))
        db_session.commit()

        token = create_access_token(data={"sub": str(learner.id), "user_id": learner.id, "role": learner.role})
        headers = {"Authorization": f"Bearer {token}"}

        res = client.get("/api/recommendations", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert len(data) >= 1
        item = data[0]

        assert "cosine_similarity" in item
        assert "cosine_similarity_percentage" in item
        assert "matching_skills" in item
        assert item["matching_skills"] == ["Docker"]
        assert item["cosine_similarity"] == 1.0
        assert item["cosine_similarity_percentage"] == 100.0

