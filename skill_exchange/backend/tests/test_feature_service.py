"""
Test Suite for Machine Learning Feature Generation Component
------------------------------------------------------------
Validates:
1. Consistency and deterministic ordering of SkillVocabulary.
2. Vectorization of user known (offered) skills.
3. Vectorization of user wanted (learning) skills.
4. Positional invariance of skills across repeated and varied calls.
5. Handling of missing skills (empty, None, nonexistent).
6. Out-of-vocabulary (OOV) tokens and duplicate handling.
7. Scikit-learn transformer compatibility and NumPy array operations.
8. Database integration with User and UserSkill models.
"""

import pytest
import numpy as np
from sqlalchemy.orm import Session

from app.ml.vocabulary import (
    SkillVocabulary,
    DEFAULT_SKILL_VOCABULARY,
    normalize_skill_name,
)
from app.ml.vectorizer import SkillVectorizer
from app.services.feature_service import FeatureService
from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.auth.security import hash_password

STATIC_HASH = hash_password("Secret123!")


# =============================================================================
# 1. SkillVocabulary Tests
# =============================================================================

class TestSkillVocabulary:
    """Tests for the SkillVocabulary class and index mapping guarantees."""

    def test_default_vocabulary_content_and_order(self):
        """Default vocabulary must match the canonical platform specification."""
        vocab = SkillVocabulary.default()
        expected = ["Python", "Java", "SQL", "React", "Machine Learning", "Docker"]
        assert vocab.skills == expected
        assert vocab.dimension == 6
        assert len(vocab) == 6

    def test_skill_to_index_mapping_positions(self):
        """Every canonical skill must map to its specified integer position."""
        vocab = SkillVocabulary.default()
        assert vocab.get_index("Python") == 0
        assert vocab.get_index("Java") == 1
        assert vocab.get_index("SQL") == 2
        assert vocab.get_index("React") == 3
        assert vocab.get_index("Machine Learning") == 4
        assert vocab.get_index("Docker") == 5

    def test_index_to_skill_retrieval(self):
        """Indices must cleanly reverse-map to their canonical names."""
        vocab = SkillVocabulary.default()
        assert vocab.get_skill(0) == "Python"
        assert vocab.get_skill(1) == "Java"
        assert vocab.get_skill(2) == "SQL"
        assert vocab.get_skill(3) == "React"
        assert vocab.get_skill(4) == "Machine Learning"
        assert vocab.get_skill(5) == "Docker"
        assert vocab.get_skill(99) is None

    def test_case_insensitivity_and_whitespace_normalization(self):
        """Lookups must be invariant to casing and extraneous whitespace."""
        vocab = SkillVocabulary.default()
        assert vocab.get_index("python") == 0
        assert vocab.get_index("PYTHON") == 0
        assert vocab.get_index("  Python  ") == 0
        assert vocab.get_index("sQl") == 2
        assert vocab.get_index("machine learning") == 4
        assert vocab.get_index("MACHINE LEARNING") == 4
        assert vocab.get_index("  Machine   Learning  ") == 4

    def test_out_of_vocabulary_skill_returns_none(self):
        """Unrecognized skill names must safely return None without throwing."""
        vocab = SkillVocabulary.default()
        assert vocab.get_index("Ruby") is None
        assert vocab.get_index("C++") is None
        assert vocab.get_index("") is None
        assert vocab.get_index(None) is None
        assert "Ruby" not in vocab
        assert "Python" in vocab

    def test_custom_vocabulary_initialization(self):
        """A user-specified vocabulary must preserve custom order and dimension."""
        custom_skills = ["Golang", "Rust", "TypeScript"]
        vocab = SkillVocabulary(skills=custom_skills)
        assert vocab.dimension == 3
        assert vocab.get_index("Golang") == 0
        assert vocab.get_index("Rust") == 1
        assert vocab.get_index("TypeScript") == 2

    def test_custom_vocabulary_deduplication(self):
        """Duplicates in source skills must be deduplicated while preserving first-seen index."""
        vocab = SkillVocabulary(skills=["Python", "python", "PYTHON", "Java"])
        assert vocab.dimension == 2
        assert vocab.skills == ["Python", "Java"]
        assert vocab.get_index("Python") == 0
        assert vocab.get_index("Java") == 1

    def test_vocabulary_from_db(self, db_session: Session):
        """Can build vocabulary dynamically from database Skill records."""
        s1 = Skill(name="PyTorch", category="AI", is_active=True)
        s2 = Skill(name="TensorFlow", category="AI", is_active=True)
        s3 = Skill(name="OldSkill", category="Legacy", is_active=False)
        db_session.add_all([s1, s2, s3])
        db_session.commit()

        # Only active skills by default
        vocab = SkillVocabulary.from_db(db_session, include_inactive=False)
        assert "PyTorch" in vocab
        assert "TensorFlow" in vocab
        assert "OldSkill" not in vocab


# =============================================================================
# 2. SkillVectorizer & Specification Vector Tests
# =============================================================================

class TestSkillVectorizer:
    """Tests for vector transformation, numerical types, and scikit-learn compliance."""

    def test_exact_prompt_specification_example(self):
        """
        Exact test for the prompt's reference example:
        Vocabulary:
          Python, Java, SQL, React, Machine Learning, Docker
        User knows:
          Python, SQL, React
        Vector:
          [1, 0, 1, 1, 0, 0]
        """
        vectorizer = SkillVectorizer()
        user_skills = ["Python", "SQL", "React"]

        # As Python list of ints
        vec_list = vectorizer.vectorize(user_skills, as_list=True)
        assert vec_list == [1, 0, 1, 1, 0, 0]

        # As NumPy array
        vec_arr = vectorizer.vectorize(user_skills, as_list=False)
        assert isinstance(vec_arr, np.ndarray)
        assert np.array_equal(vec_arr, np.array([1, 0, 1, 1, 0, 0], dtype=np.int8))

    def test_positional_invariance_regardless_of_input_order(self):
        """Input order must never alter the output feature vector indices."""
        vectorizer = SkillVectorizer()
        order_1 = ["Python", "SQL", "React"]
        order_2 = ["React", "Python", "SQL"]
        order_3 = ["SQL", "React", "Python"]

        vec1 = vectorizer.vectorize(order_1, as_list=True)
        vec2 = vectorizer.vectorize(order_2, as_list=True)
        vec3 = vectorizer.vectorize(order_3, as_list=True)

        assert vec1 == [1, 0, 1, 1, 0, 0]
        assert vec2 == [1, 0, 1, 1, 0, 0]
        assert vec3 == [1, 0, 1, 1, 0, 0]

    def test_missing_skills_returns_all_zeros(self):
        """Users with missing or empty skills must produce an all-zeros vector."""
        vectorizer = SkillVectorizer()
        all_zeros = [0, 0, 0, 0, 0, 0]

        assert vectorizer.vectorize([], as_list=True) == all_zeros
        assert vectorizer.vectorize(None, as_list=True) == all_zeros
        assert vectorizer.vectorize(set(), as_list=True) == all_zeros

        vec_arr = vectorizer.vectorize([], as_list=False)
        assert np.all(vec_arr == 0)
        assert vec_arr.shape == (6,)

    def test_out_of_vocabulary_skills_safely_ignored(self):
        """Out-of-vocabulary skills must be dropped without shifting other features."""
        vectorizer = SkillVectorizer()
        skills = ["Python", "Haskell", "Kubernetes", "Docker"]
        vec = vectorizer.vectorize(skills, as_list=True)
        # Python at 0, Docker at 5
        assert vec == [1, 0, 0, 0, 0, 1]

    def test_only_out_of_vocabulary_skills(self):
        """If all skills are OOV, output should safely be all-zeros."""
        vectorizer = SkillVectorizer()
        vec = vectorizer.vectorize(["Cobol", "Fortran"], as_list=True)
        assert vec == [0, 0, 0, 0, 0, 0]

    def test_duplicate_skills_in_input(self):
        """Duplicate skill mentions must be idempotent (remain 1, not 2)."""
        vectorizer = SkillVectorizer()
        skills = ["Python", "python", "PYTHON", "SQL", "sql"]
        vec = vectorizer.vectorize(skills, as_list=True)
        assert vec == [1, 0, 1, 0, 0, 0]

    def test_batch_vectorize_matrix_shape_and_content(self):
        """Batch vectorization must produce a 2D matrix of shape (N, D)."""
        vectorizer = SkillVectorizer()
        batch = [
            ["Python", "SQL", "React"],
            ["Java", "Docker"],
            [],
            ["Machine Learning"],
        ]

        matrix = vectorizer.batch_vectorize(batch, as_matrix=True)
        assert isinstance(matrix, np.ndarray)
        assert matrix.shape == (4, 6)
        assert np.array_equal(matrix[0], [1, 0, 1, 1, 0, 0])
        assert np.array_equal(matrix[1], [0, 1, 0, 0, 0, 1])
        assert np.array_equal(matrix[2], [0, 0, 0, 0, 0, 0])
        assert np.array_equal(matrix[3], [0, 0, 0, 0, 1, 0])

    def test_decode_vector_back_to_skill_names(self):
        """Vector decoding must correctly retrieve canonical skill names."""
        vectorizer = SkillVectorizer()
        vec = [1, 0, 1, 1, 0, 0]
        decoded = vectorizer.decode_vector(vec)
        assert decoded == ["Python", "SQL", "React"]

        empty_decoded = vectorizer.decode_vector([0, 0, 0, 0, 0, 0])
        assert empty_decoded == []

    def test_scikit_learn_transformer_api(self):
        """SkillVectorizer must function as a standard scikit-learn transformer."""
        vectorizer = SkillVectorizer()
        data = [
            ["Python", "Java"],
            ["React", "Docker"],
        ]
        # fit, transform, fit_transform
        transformed = vectorizer.fit_transform(data)
        assert isinstance(transformed, np.ndarray)
        assert transformed.shape == (2, 6)

        # inverse_transform
        inverted = vectorizer.inverse_transform(transformed)
        assert inverted == [["Python", "Java"], ["React", "Docker"]]

    def test_similarity_metrics(self):
        """Tests mathematical dot product, cosine, and Jaccard similarity."""
        v_a = [1, 0, 1, 1, 0, 0]  # Python, SQL, React (3 skills)
        v_b = [1, 0, 1, 0, 0, 0]  # Python, SQL (2 skills, subset)
        v_c = [0, 1, 0, 0, 1, 1]  # Java, ML, Docker (disjoint)

        # Dot product
        assert SkillVectorizer.dot_product(v_a, v_b) == 2
        assert SkillVectorizer.dot_product(v_a, v_c) == 0

        # Cosine similarity
        cos_ab = SkillVectorizer.cosine_similarity(v_a, v_b)
        assert 0.81 <= cos_ab <= 0.82  # 2 / (sqrt(3)*sqrt(2)) = 2 / 2.449 = 0.8165
        assert SkillVectorizer.cosine_similarity(v_a, v_c) == 0.0
        assert SkillVectorizer.cosine_similarity(v_a, [0, 0, 0, 0, 0, 0]) == 0.0

        # Jaccard similarity
        # |A ∩ B| / |A ∪ B| = 2 / 3 = 0.6667
        jaccard_ab = SkillVectorizer.jaccard_similarity(v_a, v_b)
        assert jaccard_ab == 0.6667
        assert SkillVectorizer.jaccard_similarity(v_a, v_c) == 0.0


# =============================================================================
# 3. FeatureService High-Level Tests
# =============================================================================

class TestFeatureService:
    """Tests for FeatureService orchestrations, known vs wanted vectors, and user profiles."""

    def test_service_initialization_and_metadata(self):
        """FeatureService exposes vocabulary details and dimensional properties."""
        service = FeatureService()
        assert service.dimension == 6
        assert service.get_vocabulary_size() == 6
        assert service.get_vocabulary() == [
            "Python",
            "Java",
            "SQL",
            "React",
            "Machine Learning",
            "Docker",
        ]
        assert service.get_skill_index("SQL") == 2
        assert service.get_skill_name(2) == "SQL"

    def test_vectorize_known_skills(self):
        """Known skills are converted into binary vectors."""
        service = FeatureService()
        known = ["Python", "SQL", "React"]
        vec = service.vectorize_known_skills(known, as_list=True)
        assert vec == [1, 0, 1, 1, 0, 0]

    def test_vectorize_wanted_skills(self):
        """Wanted skills are converted into binary vectors."""
        service = FeatureService()
        wanted = ["Machine Learning", "Docker"]
        vec = service.vectorize_wanted_skills(wanted, as_list=True)
        assert vec == [0, 0, 0, 0, 1, 1]

    def test_static_convenience_methods(self):
        """FeatureService class-level helpers function properly."""
        known_vec = FeatureService.generate_known_vector(["Python", "SQL", "React"])
        assert known_vec == [1, 0, 1, 1, 0, 0]

        wanted_vec = FeatureService.generate_wanted_vector(["Machine Learning", "Docker"])
        assert wanted_vec == [0, 0, 0, 0, 1, 1]

    def test_compute_exchange_match(self):
        """Match calculation evaluates compatibility between User A known and User B wanted."""
        service = FeatureService()
        user_a_known = [1, 0, 1, 1, 0, 0]   # Offers: Python, SQL, React
        user_b_wanted = [1, 0, 1, 0, 0, 0]  # Wants: Python, SQL

        match = service.compute_exchange_match(user_a_known, user_b_wanted)
        assert match["overlapping_count"] == 2
        assert match["overlapping_skills"] == ["Python", "SQL"]
        assert match["total_wanted"] == 2
        assert match["match_percentage"] == 100.0
        assert match["cosine_similarity"] > 0.8
        assert match["jaccard_similarity"] > 0.6


# =============================================================================
# 4. Database & User Model Integration Tests
# =============================================================================

class TestFeatureServiceDatabaseIntegration:
    """Integration tests connecting FeatureService with SQLAlchemy User and UserSkill models."""

    def test_vectorize_user_with_known_and_wanted_skills(self, db_session: Session):
        """User with active known and wanted skills converts into dual binary vectors."""
        # Create skills
        s_py = Skill(name="Python", category="Programming", is_active=True)
        s_sql = Skill(name="SQL", category="Database", is_active=True)
        s_react = Skill(name="React", category="Web Development", is_active=True)
        s_ml = Skill(name="Machine Learning", category="AI", is_active=True)
        s_docker = Skill(name="Docker", category="DevOps", is_active=True)
        db_session.add_all([s_py, s_sql, s_react, s_ml, s_docker])
        db_session.commit()

        # Create user
        user = User(
            name="Alice ML",
            email="alice.ml@example.com",
            password_hash=STATIC_HASH,
            role="user",
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        # Add known skills: Python, SQL, React (skill_type='offered')
        us1 = UserSkill(user_id=user.id, skill_id=s_py.id, skill_type="offered")
        us2 = UserSkill(user_id=user.id, skill_id=s_sql.id, skill_type="offered")
        us3 = UserSkill(user_id=user.id, skill_id=s_react.id, skill_type="offered")

        # Add wanted skills: Machine Learning, Docker (skill_type='wanted')
        us4 = UserSkill(user_id=user.id, skill_id=s_ml.id, skill_type="wanted")
        us5 = UserSkill(user_id=user.id, skill_id=s_docker.id, skill_type="wanted")

        db_session.add_all([us1, us2, us3, us4, us5])
        db_session.commit()
        db_session.refresh(user)

        service = FeatureService()
        features = service.vectorize_user(user, as_list=True)

        assert features["user_id"] == user.id
        assert features["user_name"] == "Alice ML"
        assert features["known_vector"] == [1, 0, 1, 1, 0, 0]
        assert features["wanted_vector"] == [0, 0, 0, 0, 1, 1]
        assert features["dimension"] == 6

    def test_vectorize_user_with_no_skills(self, db_session: Session):
        """User with no skills records produces all-zeros vectors without error."""
        user = User(
            name="Bob Novice",
            email="bob.novice@example.com",
            password_hash=STATIC_HASH,
            role="user",
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        service = FeatureService()
        features = service.vectorize_user(user, as_list=True)

        assert features["user_id"] == user.id
        assert features["known_vector"] == [0, 0, 0, 0, 0, 0]
        assert features["wanted_vector"] == [0, 0, 0, 0, 0, 0]

    def test_vectorize_user_by_id_db_lookup(self, db_session: Session):
        """Vectorize user directly by querying user ID from DB."""
        user = User(
            name="Charlie Coder",
            email="charlie.coder@example.com",
            password_hash=STATIC_HASH,
            role="user",
            is_active=True,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        s_java = Skill(name="Java", category="Programming", is_active=True)
        db_session.add(s_java)
        db_session.commit()

        us = UserSkill(user_id=user.id, skill_id=s_java.id, skill_type="offered")
        db_session.add(us)
        db_session.commit()

        service = FeatureService()
        features = service.vectorize_user_by_id(db_session, user.id, as_list=True)
        assert features["user_id"] == user.id
        assert features["known_vector"] == [0, 1, 0, 0, 0, 0]  # Java at index 1
        assert features["wanted_vector"] == [0, 0, 0, 0, 0, 0]

    def test_batch_vectorize_users(self, db_session: Session):
        """Batch vectorization of multiple User model instances."""
        u1 = User(name="User 1", email="u1@test.com", password_hash=STATIC_HASH, is_active=True)
        u2 = User(name="User 2", email="u2@test.com", password_hash=STATIC_HASH, is_active=True)
        db_session.add_all([u1, u2])
        db_session.commit()

        service = FeatureService()
        batch_list = service.batch_vectorize_users([u1, u2], as_matrix=False)
        assert len(batch_list) == 2
        assert batch_list[0]["known_vector"] == [0, 0, 0, 0, 0, 0]

        batch_matrix = service.batch_vectorize_users([u1, u2], as_matrix=True)
        assert "known_matrix" in batch_matrix
        assert "wanted_matrix" in batch_matrix
        assert batch_matrix["known_matrix"].shape == (2, 6)

