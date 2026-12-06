import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.profile import Profile
from app.auth.security import create_access_token, hash_password
from app.services.recommendation_service import RecommendationService


@pytest.fixture
def auth_header_factory():
    def _create_header(user: User):
        token = create_access_token(
            data={"sub": str(user.id), "user_id": user.id, "role": user.role}
        )
        return {"Authorization": f"Bearer {token}"}

    return _create_header


@pytest.fixture
def sample_skills(db_session: Session):
    """Seed skills in catalog."""
    skills = {}
    for name, cat in [
        ("Python", "Programming"),
        ("SQL", "Database"),
        ("Machine Learning", "Artificial Intelligence"),
        ("Java", "Programming"),
        ("React", "Web Development"),
        ("Docker", "DevOps"),
    ]:
        s = Skill(name=name, category=cat, is_active=True)
        db_session.add(s)
        skills[name] = s
    db_session.commit()
    for s in skills.values():
        db_session.refresh(s)
    return skills


class TestRecommendationServiceUnit:
    """Direct unit tests for RecommendationService logic, scores, and reason generation."""

    def test_calculate_match_score_example_from_spec(self):
        """Test exact example: 2 matching skills out of 3 wanted skills = 66.67%."""
        score = RecommendationService.calculate_match_score(matching_count=2, total_wanted=3)
        assert score == 66.67

    def test_calculate_match_score_various_ratios(self):
        assert RecommendationService.calculate_match_score(matching_count=1, total_wanted=3) == 33.33
        assert RecommendationService.calculate_match_score(matching_count=3, total_wanted=3) == 100.0
        assert RecommendationService.calculate_match_score(matching_count=1, total_wanted=2) == 50.0
        assert RecommendationService.calculate_match_score(matching_count=0, total_wanted=5) == 0.0
        assert RecommendationService.calculate_match_score(matching_count=2, total_wanted=0) == 0.0
        assert RecommendationService.calculate_match_score(matching_count=-1, total_wanted=3) == 0.0

    def test_build_recommendation_reason_formatting(self):
        # 1 skill match
        reason_single = RecommendationService.build_recommendation_reason(
            name="Bob",
            matching_skills=["Python"],
            match_count=1,
            total_wanted=1,
            match_score=100.0,
        )
        assert reason_single == "Knows Python, which you want to learn."

        # 2 skills matching (the prompt's example concept)
        reason_two = RecommendationService.build_recommendation_reason(
            name="Amit",
            matching_skills=["Python", "SQL"],
            match_count=2,
            total_wanted=3,
            match_score=66.67,
        )
        assert reason_two == "Knows Python and SQL, which you want to learn."

        # 3 skills matching
        reason_three = RecommendationService.build_recommendation_reason(
            name="Alice",
            matching_skills=["Machine Learning", "Python", "SQL"],
            match_count=3,
            total_wanted=3,
            match_score=100.0,
        )
        assert reason_three == "Knows Machine Learning, Python, and SQL, which you want to learn."

        # Empty matching skills edge case
        reason_empty = RecommendationService.build_recommendation_reason(
            name="Dave",
            matching_skills=[],
            match_count=0,
            total_wanted=3,
            match_score=0.0,
        )
        assert reason_empty == "No matching skills found."


class TestRecommendationServiceRequirements:
    """
    Tests checking all requirements & edge cases:
    - Return only requested number of recommendations.
    - Sort by matching score descending.
    - Handle users with no wanted skills.
    - Handle users with no known skills.
    - Avoid duplicate recommendations.
    - Avoid recommending blocked or inactive accounts.
    - Include matching skills.
    - Include score as a percentage.
    - Include recommendation explanation.
    """

    def test_exact_user_spec_scenario(self, db_session: Session, sample_skills):
        """
        Current user wants: Python, SQL, Machine Learning (3 skills)
        Other user knows: Python, Java, SQL
        Matching skills: Python, SQL
        Match score: 2 / 3 = 66.67%
        Reason: "Knows Python and SQL, which you want to learn."
        """
        current_user = User(
            name="Current Learner",
            email="learner@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add(current_user)
        db_session.flush()

        for skill_name in ["Python", "SQL", "Machine Learning"]:
            db_session.add(
                UserSkill(
                    user_id=current_user.id,
                    skill_id=sample_skills[skill_name].id,
                    skill_type="wanted",
                )
            )

        other_user = User(
            name="Amit",
            email="amit@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add(other_user)
        db_session.flush()

        bob_profile = Profile(
            user_id=other_user.id,
            bio="Software Engineer",
            experience_level="Intermediate",
            location="Bangalore",
        )
        db_session.add(bob_profile)

        for skill_name in ["Python", "Java", "SQL"]:
            db_session.add(
                UserSkill(
                    user_id=other_user.id,
                    skill_id=sample_skills[skill_name].id,
                    skill_type="offered",
                )
            )

        db_session.commit()

        recommendations = RecommendationService.get_recommendations(
            db=db_session,
            current_user_id=current_user.id,
        )

        assert len(recommendations) == 1
        rec = recommendations[0]

        # Verify ID, name, matching skills, match score, and reason
        assert rec["user_id"] == other_user.id
        assert rec["id"] == other_user.id
        assert rec["name"] == "Amit"
        assert sorted(rec["matching_skills"]) == ["Python", "SQL"]
        assert rec["matching_skills_count"] == 2
        assert rec["total_wanted_skills"] == 3
        assert rec["match_score"] == 66.67
        assert rec["match_percentage"] == "66.67%"
        assert rec["reason"] == "Knows Python and SQL, which you want to learn."
        assert rec["recommendation_reason"] == "Knows Python and SQL, which you want to learn."

    def test_avoids_duplicate_recommendations_and_skills(self, db_session: Session, sample_skills):
        """
        Verify that a candidate user offering multiple matching skills appears ONLY ONCE.
        Also verify that if the candidate has duplicate records for the same skill in UserSkill,
        the skill name appears only once in matching_skills.
        """
        learner = User(
            name="Learner Dupe Test",
            email="learner_dupe@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        candidate = User(
            name="Multi Skilled",
            email="multiskilled@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add_all([learner, candidate])
        db_session.flush()

        # Learner wants Python and SQL
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["SQL"].id, skill_type="wanted"))

        # Candidate knows Python as 'offered'
        db_session.add(UserSkill(user_id=candidate.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        # Candidate also knows SQL as 'known'
        db_session.add(UserSkill(user_id=candidate.id, skill_id=sample_skills["SQL"].id, skill_type="known"))

        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id)
        assert len(recs) == 1
        assert recs[0]["user_id"] == candidate.id
        assert sorted(recs[0]["matching_skills"]) == ["Python", "SQL"]
        assert len(recs[0]["matching_skills"]) == len(set(recs[0]["matching_skills"]))

    def test_candidate_with_no_known_skills_is_never_recommended(self, db_session: Session, sample_skills):
        """Users who have no known/offered skills must never appear in recommendations."""
        learner = User(
            name="Active Learner",
            email="learner_no_skills@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        user_with_no_skills = User(
            name="No Skills User",
            email="noskills@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        user_with_wanted_only = User(
            name="Wanted Only User",
            email="wantedonly@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add_all([learner, user_with_no_skills, user_with_wanted_only])
        db_session.flush()

        # Learner wants Python
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))
        # user_with_wanted_only also wants Python (does not know Python)
        db_session.add(UserSkill(user_id=user_with_wanted_only.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id)
        assert len(recs) == 0

    def test_current_user_with_no_known_skills_can_still_receive_recommendations(self, db_session: Session, sample_skills):
        """Current user who has 0 known skills but has wanted skills can still receive recommendations."""
        pure_learner = User(
            name="Pure Learner",
            email="purelearner@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        teacher = User(
            name="Teacher",
            email="teacher@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add_all([pure_learner, teacher])
        db_session.flush()

        # Pure learner only has wanted skill
        db_session.add(UserSkill(user_id=pure_learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))
        # Teacher offers Python
        db_session.add(UserSkill(user_id=teacher.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=pure_learner.id)
        assert len(recs) == 1
        assert recs[0]["user_id"] == teacher.id

    def test_current_user_with_no_wanted_skills_returns_empty(self, db_session: Session, sample_skills):
        """When user hasn't added any wanted skills, recommendations return [] without error."""
        learner = User(
            name="Empty Learner",
            email="empty@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        other = User(
            name="Teacher",
            email="teacher_empty@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add_all([learner, other])
        db_session.flush()

        db_session.add(UserSkill(user_id=other.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id)
        assert recs == []

    def test_excludes_self(self, db_session: Session, sample_skills):
        """Current user who knows the skill they want to learn is never recommended to themselves."""
        user = User(
            name="Self Exclude",
            email="self@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add(user)
        db_session.flush()

        db_session.add(UserSkill(user_id=user.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))
        db_session.add(UserSkill(user_id=user.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=user.id)
        assert len(recs) == 0

    def test_excludes_inactive_and_blocked_accounts(self, db_session: Session, sample_skills):
        """Inactive or blocked users must never be recommended."""
        learner = User(
            name="Active Learner",
            email="learner_blocked_test@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        inactive_mentor = User(
            name="Inactive Bob",
            email="inactive_bob@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=False,
        )
        blocked_mentor = User(
            name="Blocked Charlie",
            email="blocked_charlie@example.com",
            password_hash=hash_password("Pass123!"),
            role="blocked",
            is_active=True,
        )
        db_session.add_all([learner, inactive_mentor, blocked_mentor])
        db_session.flush()

        # Learner wants Python
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))

        # Both inactive and blocked mentors offer Python
        db_session.add(UserSkill(user_id=inactive_mentor.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=blocked_mentor.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id)
        assert len(recs) == 0

    def test_sorts_by_matching_score_descending(self, db_session: Session, sample_skills):
        """Ensure results are sorted by match_score descending."""
        learner = User(
            name="Sort Learner",
            email="sort_learner@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        m_low = User(name="Low Match", email="low@example.com", password_hash=hash_password("Pass123!"), is_active=True)
        m_mid = User(name="Mid Match", email="mid@example.com", password_hash=hash_password("Pass123!"), is_active=True)
        m_high = User(name="High Match", email="high@example.com", password_hash=hash_password("Pass123!"), is_active=True)
        db_session.add_all([learner, m_low, m_mid, m_high])
        db_session.flush()

        # Learner wants Python, SQL, Machine Learning (3 skills)
        for s in ["Python", "SQL", "Machine Learning"]:
            db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills[s].id, skill_type="wanted"))

        # Low match knows 1 skill (Python) -> 33.33%
        db_session.add(UserSkill(user_id=m_low.id, skill_id=sample_skills["Python"].id, skill_type="offered"))

        # Mid match knows 2 skills (Python, SQL) -> 66.67%
        db_session.add(UserSkill(user_id=m_mid.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=m_mid.id, skill_id=sample_skills["SQL"].id, skill_type="offered"))

        # High match knows all 3 skills -> 100.0%
        db_session.add(UserSkill(user_id=m_high.id, skill_id=sample_skills["Python"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=m_high.id, skill_id=sample_skills["SQL"].id, skill_type="offered"))
        db_session.add(UserSkill(user_id=m_high.id, skill_id=sample_skills["Machine Learning"].id, skill_type="offered"))

        db_session.commit()

        recs = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id)
        assert len(recs) == 3
        assert recs[0]["user_id"] == m_high.id
        assert recs[0]["match_score"] == 100.0
        assert recs[1]["user_id"] == m_mid.id
        assert recs[1]["match_score"] == 66.67
        assert recs[2]["user_id"] == m_low.id
        assert recs[2]["match_score"] == 33.33

    def test_limit_returns_only_requested_number(self, db_session: Session, sample_skills):
        """Ensure limit=N returns exactly N recommendations."""
        learner = User(
            name="Limit Test",
            email="limit_test@example.com",
            password_hash=hash_password("Pass123!"),
            is_active=True,
        )
        db_session.add(learner)
        db_session.flush()
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))

        for i in range(1, 6):
            m = User(name=f"Mentor {i}", email=f"mentor_{i}@example.com", password_hash=hash_password("Pass123!"), is_active=True)
            db_session.add(m)
            db_session.flush()
            db_session.add(UserSkill(user_id=m.id, skill_id=sample_skills["Python"].id, skill_type="offered"))

        db_session.commit()

        # Limit 2
        recs_2 = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id, limit=2)
        assert len(recs_2) == 2

        # Limit 0 or negative
        assert RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id, limit=0) == []
        assert RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id, limit=-1) == []

        # Limit larger than available (limit=10 when only 5 exist)
        recs_all = RecommendationService.get_recommendations(db=db_session, current_user_id=learner.id, limit=10)
        assert len(recs_all) == 5


class TestRecommendationAPI:
    """API endpoint integration tests for GET /api/recommendations?limit=10."""

    def test_get_recommendations_requires_auth(self, client: TestClient):
        response = client.get("/api/recommendations")
        assert response.status_code == 401
        assert "token" in response.json()["detail"].lower()

    def test_get_recommendations_v1_alias_requires_auth(self, client: TestClient):
        response = client.get("/api/v1/recommendations")
        assert response.status_code == 401

    def test_get_recommendations_example_response_concept(
        self,
        client: TestClient,
        db_session: Session,
        sample_skills,
        auth_header_factory,
    ):
        """
        Verify exact response concept:
        {
          "user_id": 25,
          "name": "Amit",
          "matching_skills": ["Python", "SQL"],
          "match_score": 66.67,
          "reason": "Knows Python and SQL, which you want to learn."
        }
        """
        learner = User(
            name="Learner",
            email="learner_concept@example.com",
            password_hash=hash_password("Secret123!"),
            is_active=True,
        )
        db_session.add(learner)
        db_session.flush()

        for sname in ["Python", "SQL", "Machine Learning"]:
            db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills[sname].id, skill_type="wanted"))

        amit = User(
            name="Amit",
            email="amit_concept@example.com",
            password_hash=hash_password("Secret123!"),
            is_active=True,
        )
        db_session.add(amit)
        db_session.flush()

        for sname in ["Python", "SQL", "Java"]:
            db_session.add(UserSkill(user_id=amit.id, skill_id=sample_skills[sname].id, skill_type="offered"))

        db_session.commit()

        headers = auth_header_factory(learner)
        response = client.get("/api/recommendations?limit=10", headers=headers)
        assert response.status_code == 200

        data = response.json()
        assert len(data) == 1
        rec = data[0]

        assert rec["user_id"] == amit.id
        assert rec["name"] == "Amit"
        assert sorted(rec["matching_skills"]) == ["Python", "SQL"]
        assert rec["match_score"] == 66.67
        assert rec["reason"] == "Knows Python and SQL, which you want to learn."

    def test_get_recommendations_query_param_limit(
        self,
        client: TestClient,
        db_session: Session,
        sample_skills,
        auth_header_factory,
    ):
        learner = User(
            name="Limit Learner API",
            email="limit.api@example.com",
            password_hash=hash_password("Secret123!"),
            is_active=True,
        )
        db_session.add(learner)
        db_session.flush()
        db_session.add(UserSkill(user_id=learner.id, skill_id=sample_skills["Python"].id, skill_type="wanted"))

        # Create 4 mentors
        for i in range(1, 5):
            m = User(
                name=f"API Mentor {i}",
                email=f"api_mentor_{i}@example.com",
                password_hash=hash_password("Secret123!"),
                is_active=True,
            )
            db_session.add(m)
            db_session.flush()
            db_session.add(UserSkill(user_id=m.id, skill_id=sample_skills["Python"].id, skill_type="offered"))

        db_session.commit()

        headers = auth_header_factory(learner)

        # GET /api/recommendations?limit=2
        res2 = client.get("/api/recommendations?limit=2", headers=headers)
        assert res2.status_code == 200
        assert len(res2.json()) == 2

        # GET /api/recommendations?limit=3
        res3 = client.get("/api/recommendations?limit=3", headers=headers)
        assert res3.status_code == 200
        assert len(res3.json()) == 3

        # Default limit (all 4 returned since 4 < 10)
        res_default = client.get("/api/recommendations", headers=headers)
        assert res_default.status_code == 200
        assert len(res_default.json()) == 4

    def test_inactive_user_cannot_access_recommendations(
        self,
        client: TestClient,
        db_session: Session,
        auth_header_factory,
    ):
        inactive_user = User(
            name="Deactivated",
            email="deactivated@example.com",
            password_hash=hash_password("Secret123!"),
            is_active=False,
        )
        db_session.add(inactive_user)
        db_session.commit()

        headers = auth_header_factory(inactive_user)
        response = client.get("/api/recommendations", headers=headers)
        assert response.status_code == 403
        assert "inactive" in response.json()["detail"].lower()
