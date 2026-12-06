"""
Feature Generation Service
--------------------------
Converts user skill profiles into numerical binary feature representations
for downstream Machine Learning, clustering, and recommendation models.
"""

from typing import Any, Dict, Iterable, List, Optional, Sequence, Union
import numpy as np
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.ml.vocabulary import (
    SkillVocabulary,
    DEFAULT_SKILL_VOCABULARY,
    normalize_skill_name,
)
from app.ml.vectorizer import SkillVectorizer, extract_skill_name
from app.models.user import User
from app.models.skill import Skill, UserSkill


class FeatureService:
    """
    Feature generation service for the Skill Exchange Platform.

    Responsibilities:
    1. Maintain a consistent, deterministic skill vocabulary.
    2. Convert user known (offered) skills into binary feature vectors.
    3. Convert user wanted (learning) skills into binary feature vectors.
    4. Guarantee positional stability for all vocabulary tokens.
    5. Robustly handle missing skills, empty profiles, and out-of-vocabulary tokens.
    """

    # Global default vectorizer instance using the canonical vocabulary
    _default_vectorizer: SkillVectorizer = SkillVectorizer()

    def __init__(
        self,
        vocabulary: Optional[Union[SkillVocabulary, Iterable[str]]] = None,
        dtype: Any = np.int8,
    ):
        """
        Initialize a FeatureService instance.
        If vocabulary is None, uses the default SkillVocabulary.
        """
        self.vectorizer = SkillVectorizer(vocabulary=vocabulary, dtype=dtype)

    # =========================================================================
    # Vocabulary Management
    # =========================================================================

    @property
    def vocabulary(self) -> SkillVocabulary:
        """Get the active SkillVocabulary."""
        return self.vectorizer.vocabulary

    @property
    def dimension(self) -> int:
        """Get the dimensionality (number of features) of the generated vectors."""
        return self.vectorizer.dimension

    def get_vocabulary(self) -> List[str]:
        """Return the ordered list of canonical skills in the vocabulary."""
        return self.vectorizer.vocabulary.skills

    def get_vocabulary_size(self) -> int:
        """Return the total number of features in the vocabulary."""
        return self.vectorizer.dimension

    def get_skill_index(self, skill_name: str) -> Optional[int]:
        """Retrieve the exact vector index position for a skill name."""
        return self.vectorizer.vocabulary.get_index(skill_name)

    def get_skill_name(self, index: int) -> Optional[str]:
        """Retrieve the canonical skill name for a given vector index."""
        return self.vectorizer.vocabulary.get_skill(index)

    def set_vocabulary(self, vocabulary: Union[SkillVocabulary, Iterable[str]]) -> None:
        """Update or replace the active vocabulary for this service instance."""
        if isinstance(vocabulary, SkillVocabulary):
            self.vectorizer = SkillVectorizer(vocabulary=vocabulary)
        else:
            self.vectorizer = SkillVectorizer(vocabulary=SkillVocabulary(skills=vocabulary))

    def load_vocabulary_from_db(
        self,
        db: Session,
        include_inactive: bool = False,
        sort_alphabetical: bool = False,
    ) -> SkillVocabulary:
        """
        Dynamically reload the vocabulary from all active skills in the database.
        """
        new_vocab = SkillVocabulary.from_db(
            db=db,
            include_inactive=include_inactive,
            sort_alphabetical=sort_alphabetical,
        )
        self.set_vocabulary(new_vocab)
        return new_vocab

    # =========================================================================
    # Skill Extraction Helpers
    # =========================================================================

    @staticmethod
    def extract_user_known_skills(user: User) -> List[str]:
        """
        Extract known / offered skill names from a User instance.
        Inspects:
        - user.known_skills (relationship to Skill)
        - user.skills_offered (relationship to UserSkill)
        - user.user_skills (filtering skill_type in ('offered', 'known'))
        """
        if not user:
            return []

        skills = []
        # 1. Try known_skills relationship
        if hasattr(user, "known_skills") and user.known_skills:
            for s in user.known_skills:
                name = extract_skill_name(s)
                if name:
                    skills.append(name)
            if skills:
                return skills

        # 2. Try skills_offered relationship
        if hasattr(user, "skills_offered") and user.skills_offered:
            for s in user.skills_offered:
                name = extract_skill_name(s)
                if name:
                    skills.append(name)
            if skills:
                return skills

        # 3. Fallback to user_skills
        if hasattr(user, "user_skills") and user.user_skills:
            for us in user.user_skills:
                if getattr(us, "skill_type", None) in ("offered", "known"):
                    name = extract_skill_name(us)
                    if name:
                        skills.append(name)

        return skills

    @staticmethod
    def extract_user_wanted_skills(user: User) -> List[str]:
        """
        Extract wanted / learning skill names from a User instance.
        Inspects:
        - user.wanted_skills / user.learning_skills (relationship to Skill)
        - user.skills_wanted (relationship to UserSkill)
        - user.user_skills (filtering skill_type == 'wanted')
        """
        if not user:
            return []

        skills = []
        # 1. Try wanted_skills relationship
        if hasattr(user, "wanted_skills") and user.wanted_skills:
            for s in user.wanted_skills:
                name = extract_skill_name(s)
                if name:
                    skills.append(name)
            if skills:
                return skills

        # 2. Try learning_skills relationship
        if hasattr(user, "learning_skills") and user.learning_skills:
            for s in user.learning_skills:
                name = extract_skill_name(s)
                if name:
                    skills.append(name)
            if skills:
                return skills

        # 3. Try skills_wanted relationship
        if hasattr(user, "skills_wanted") and user.skills_wanted:
            for s in user.skills_wanted:
                name = extract_skill_name(s)
                if name:
                    skills.append(name)
            if skills:
                return skills

        # 4. Fallback to user_skills
        if hasattr(user, "user_skills") and user.user_skills:
            for us in user.user_skills:
                if getattr(us, "skill_type", None) == "wanted":
                    name = extract_skill_name(us)
                    if name:
                        skills.append(name)

        return skills

    # =========================================================================
    # Vectorization Methods (Instance)
    # =========================================================================

    def vectorize_known_skills(
        self,
        skills: Optional[Iterable[Any]],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """
        Convert a collection of known skills into a binary vector.
        Missing / empty input produces an all-zeros vector.
        """
        return self.vectorizer.vectorize(skills, as_list=as_list)

    def vectorize_wanted_skills(
        self,
        skills: Optional[Iterable[Any]],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """
        Convert a collection of wanted skills into a binary vector.
        Missing / empty input produces an all-zeros vector.
        """
        return self.vectorizer.vectorize(skills, as_list=as_list)

    def vectorize_user_known_skills(
        self,
        user: Optional[User],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """
        Extract and vectorize known skills from a User model instance.
        """
        if not user:
            dim = self.dimension
            vec = np.zeros(dim, dtype=self.vectorizer.dtype)
            return vec.tolist() if as_list else vec
        known = self.extract_user_known_skills(user)
        return self.vectorize_known_skills(known, as_list=as_list)

    def vectorize_user_wanted_skills(
        self,
        user: Optional[User],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """
        Extract and vectorize wanted skills from a User model instance.
        """
        if not user:
            dim = self.dimension
            vec = np.zeros(dim, dtype=self.vectorizer.dtype)
            return vec.tolist() if as_list else vec
        wanted = self.extract_user_wanted_skills(user)
        return self.vectorize_wanted_skills(wanted, as_list=as_list)

    def vectorize_user(
        self,
        user: User,
        as_list: bool = True,
    ) -> Dict[str, Any]:
        """
        Produce a complete feature dictionary for a given User.
        Includes known_vector, wanted_vector, active skills, and vocabulary metadata.
        """
        known_skills = self.extract_user_known_skills(user) if user else []
        wanted_skills = self.extract_user_wanted_skills(user) if user else []

        known_vector = self.vectorize_known_skills(known_skills, as_list=as_list)
        wanted_vector = self.vectorize_wanted_skills(wanted_skills, as_list=as_list)

        return {
            "user_id": getattr(user, "id", None) if user else None,
            "user_name": getattr(user, "name", "") if user else "",
            "known_skills": known_skills,
            "wanted_skills": wanted_skills,
            "known_vector": known_vector,
            "wanted_vector": wanted_vector,
            "vocabulary": self.get_vocabulary(),
            "dimension": self.dimension,
        }

    def vectorize_user_by_id(
        self,
        db: Session,
        user_id: int,
        as_list: bool = True,
    ) -> Dict[str, Any]:
        """
        Fetch a user by ID from the database and generate their feature vectors.
        """
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found",
            )
        return self.vectorize_user(user, as_list=as_list)

    def batch_vectorize_users(
        self,
        users: Sequence[User],
        as_matrix: bool = False,
    ) -> Union[List[Dict[str, Any]], Dict[str, np.ndarray]]:
        """
        Vectorize a collection of users.
        If as_matrix is True, returns a dict with 'known_matrix' and 'wanted_matrix'
        as 2D NumPy arrays of shape (N, D).
        """
        if as_matrix:
            known_rows = []
            wanted_rows = []
            user_ids = []
            for u in users:
                user_ids.append(getattr(u, "id", None))
                known_rows.append(self.vectorize_user_known_skills(u, as_list=False))
                wanted_rows.append(self.vectorize_user_wanted_skills(u, as_list=False))
            return {
                "user_ids": user_ids,
                "known_matrix": np.vstack(known_rows) if known_rows else np.empty((0, self.dimension)),
                "wanted_matrix": np.vstack(wanted_rows) if wanted_rows else np.empty((0, self.dimension)),
                "vocabulary": self.get_vocabulary(),
                "dimension": self.dimension,
            }
        return [self.vectorize_user(u, as_list=True) for u in users]

    def decode_vector(self, vector: Union[np.ndarray, Sequence[int]]) -> List[str]:
        """
        Decode a binary vector back into canonical skill names.
        """
        return self.vectorizer.decode_vector(vector)

    def compute_exchange_match(
        self,
        user_a_known: Union[np.ndarray, Sequence[int]],
        user_b_wanted: Union[np.ndarray, Sequence[int]],
    ) -> Dict[str, Any]:
        """
        Evaluate match metrics between User A's known skills and User B's wanted skills.
        """
        vec_a = np.asarray(user_a_known, dtype=int).ravel()
        vec_b = np.asarray(user_b_wanted, dtype=int).ravel()

        overlapping_mask = (vec_a > 0) & (vec_b > 0)
        overlapping_count = int(np.sum(overlapping_mask))
        overlapping_skills = [
            self.vocabulary.get_skill(idx)
            for idx, is_overlap in enumerate(overlapping_mask)
            if is_overlap and self.vocabulary.get_skill(idx) is not None
        ]

        total_wanted = int(np.sum(vec_b > 0))
        match_percentage = round((overlapping_count / total_wanted * 100), 2) if total_wanted > 0 else 0.0

        return {
            "overlapping_count": overlapping_count,
            "overlapping_skills": overlapping_skills,
            "total_wanted": total_wanted,
            "match_percentage": match_percentage,
            "cosine_similarity": SkillVectorizer.cosine_similarity(vec_a, vec_b),
            "jaccard_similarity": SkillVectorizer.jaccard_similarity(vec_a, vec_b),
        }

    # =========================================================================
    # Static Convenience Methods (using default reference vocabulary)
    # =========================================================================

    @classmethod
    def default_vocabulary(cls) -> List[str]:
        """Return the default canonical skill vocabulary."""
        return list(DEFAULT_SKILL_VOCABULARY)

    @classmethod
    def generate_known_vector(
        cls,
        skills: Optional[Iterable[Any]],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """Generate a known skills vector using the default reference vocabulary."""
        return cls._default_vectorizer.vectorize(skills, as_list=as_list)

    @classmethod
    def generate_wanted_vector(
        cls,
        skills: Optional[Iterable[Any]],
        as_list: bool = True,
    ) -> Union[List[int], np.ndarray]:
        """Generate a wanted skills vector using the default reference vocabulary."""
        return cls._default_vectorizer.vectorize(skills, as_list=as_list)

    @classmethod
    def generate_user_features(
        cls,
        user: User,
        as_list: bool = True,
    ) -> Dict[str, Any]:
        """Generate full feature vectors for a user using default reference vocabulary."""
        service = cls()
        return service.vectorize_user(user, as_list=as_list)

