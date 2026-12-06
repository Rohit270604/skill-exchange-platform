"""
Skill Vectorizer Module
-----------------------
Converts user skill collections into numerical binary feature vectors
using NumPy and scikit-learn compatible interfaces.
"""

from typing import Any, Iterable, List, Optional, Sequence, Union
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.metrics.pairwise import cosine_similarity as sklearn_cosine_similarity

from app.ml.vocabulary import SkillVocabulary, DEFAULT_SKILL_VOCABULARY


def extract_skill_name(item: Any) -> Optional[str]:
    """
    Safely extract a skill name from various input formats:
    - str
    - Skill model instance (item.name)
    - UserSkill model instance (item.skill.name or item.name)
    - dict with 'name' or 'skill_name'
    """
    if item is None:
        return None
    if isinstance(item, str):
        return item
    if hasattr(item, "skill") and hasattr(item.skill, "name"):
        return item.skill.name
    if hasattr(item, "name"):
        return getattr(item, "name")
    if isinstance(item, dict):
        return item.get("name") or item.get("skill_name")
    return str(item)


class SkillVectorizer(BaseEstimator, TransformerMixin):
    """
    Transforms collections of skill names into binary feature vectors.

    Given a vocabulary of size D, each user is encoded as a D-dimensional binary
    vector v in {0, 1}^D, where v[i] = 1 if the user possesses/desires the i-th
    skill in the vocabulary, and 0 otherwise.

    Scikit-learn compatible:
      vectorizer = SkillVectorizer()
      X = vectorizer.fit_transform([["Python", "SQL"], ["React"]])
    """

    def __init__(
        self,
        vocabulary: Optional[Union[SkillVocabulary, Iterable[str]]] = None,
        dtype: Any = np.int8,
    ):
        """
        Initialize the vectorizer with a fixed or custom vocabulary.
        If vocabulary is None, uses the default SkillVocabulary.
        """
        if isinstance(vocabulary, SkillVocabulary):
            self.vocabulary_ = vocabulary
        elif vocabulary is not None:
            self.vocabulary_ = SkillVocabulary(skills=vocabulary)
        else:
            self.vocabulary_ = SkillVocabulary.default()

        self.dtype = dtype

    @property
    def vocabulary(self) -> SkillVocabulary:
        """Access the underlying SkillVocabulary instance."""
        return self.vocabulary_

    @property
    def dimension(self) -> int:
        """Vector dimensionality (number of features)."""
        return self.vocabulary_.dimension

    def fit(self, X: Optional[Iterable[Iterable[Any]]] = None, y=None) -> "SkillVectorizer":
        """
        Fit the vectorizer. If an explicit vocabulary was not provided and X is given,
        learns vocabulary from the unique skills in X.
        """
        if X is not None and self.vocabulary_ is None:
            unique_skills = []
            seen = set()
            for skill_collection in X:
                if not skill_collection:
                    continue
                for item in skill_collection:
                    name = extract_skill_name(item)
                    if name and name.lower() not in seen:
                        seen.add(name.lower())
                        unique_skills.append(name)
            self.vocabulary_ = SkillVocabulary(skills=unique_skills)
        return self

    def transform(self, X: Iterable[Optional[Iterable[Any]]]) -> np.ndarray:
        """
        Transform a batch of skill collections into a 2D binary matrix of shape (N, D).
        """
        return self.batch_vectorize(X, as_matrix=True)

    def fit_transform(self, X: Iterable[Optional[Iterable[Any]]], y=None) -> np.ndarray:
        """Fit to data, then transform it."""
        return self.fit(X, y).transform(X)

    def inverse_transform(self, X: Union[np.ndarray, Sequence[Sequence[int]]]) -> List[List[str]]:
        """
        Transform binary vectors back to their canonical skill names.
        """
        arr = np.asarray(X)
        if arr.ndim == 1:
            arr = arr.reshape(1, -1)

        result = []
        for row in arr:
            skills = [
                self.vocabulary_.get_skill(idx)
                for idx, val in enumerate(row)
                if val > 0 and self.vocabulary_.get_skill(idx) is not None
            ]
            result.append(skills)
        return result

    def vectorize(
        self,
        skills: Optional[Iterable[Any]],
        as_list: bool = False,
    ) -> Union[np.ndarray, List[int]]:
        """
        Convert a collection of skills into a single 1D binary vector.

        Parameters:
        - skills: An iterable of skill names, Skill objects, or UserSkill objects.
                  If None or empty, returns an all-zeros vector.
        - as_list: If True, returns a standard Python list of ints [1, 0, 1, ...],
                   otherwise returns a 1D NumPy array.

        Returns:
        - 1D binary vector of size len(vocabulary).
        """
        dim = self.dimension
        vec = np.zeros(dim, dtype=self.dtype)

        if not skills:
            return vec.tolist() if as_list else vec

        for item in skills:
            name = extract_skill_name(item)
            if not name:
                continue
            idx = self.vocabulary_.get_index(name)
            if idx is not None and 0 <= idx < dim:
                vec[idx] = 1

        return vec.tolist() if as_list else vec

    def batch_vectorize(
        self,
        skills_batch: Iterable[Optional[Iterable[Any]]],
        as_matrix: bool = True,
    ) -> Union[np.ndarray, List[List[int]]]:
        """
        Transform multiple users' skill collections into a 2D binary matrix.

        Parameters:
        - skills_batch: Iterable of skill collections (one collection per user).
        - as_matrix: If True, returns a 2D NumPy array of shape (N, D).
                     If False, returns a list of lists.
        """
        rows = [self.vectorize(skills, as_list=not as_matrix) for skills in skills_batch]
        if as_matrix:
            if not rows:
                return np.empty((0, self.dimension), dtype=self.dtype)
            return np.vstack(rows).astype(self.dtype)
        return rows

    def decode_vector(self, vector: Union[np.ndarray, Sequence[int]]) -> List[str]:
        """
        Convert a single 1D binary vector back into a list of canonical skill names.
        """
        vec = np.asarray(vector).ravel()
        decoded = []
        for idx, val in enumerate(vec):
            if val > 0:
                skill_name = self.vocabulary_.get_skill(idx)
                if skill_name:
                    decoded.append(skill_name)
        return decoded

    # =========================================================================
    # Vector Mathematical & Similarity Utilities
    # =========================================================================

    @staticmethod
    def dot_product(vec_a: Union[np.ndarray, Sequence[int]], vec_b: Union[np.ndarray, Sequence[int]]) -> int:
        """
        Compute the inner product of two binary vectors.
        In binary skill vectors, this equals the count of overlapping skills.
        """
        a = np.asarray(vec_a, dtype=int).ravel()
        b = np.asarray(vec_b, dtype=int).ravel()
        return int(np.dot(a, b))

    @staticmethod
    def cosine_similarity(
        vec_a: Union[np.ndarray, Sequence[int]],
        vec_b: Union[np.ndarray, Sequence[int]],
    ) -> float:
        """
        Compute cosine similarity between two skill vectors.
        Returns 0.0 if either vector is all-zeros.
        """
        a = np.asarray(vec_a, dtype=float).reshape(1, -1)
        b = np.asarray(vec_b, dtype=float).reshape(1, -1)
        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)
        if norm_a == 0 or norm_b == 0:
            return 0.0
        sim = sklearn_cosine_similarity(a, b)[0][0]
        return float(round(sim, 4))

    @staticmethod
    def jaccard_similarity(
        vec_a: Union[np.ndarray, Sequence[int]],
        vec_b: Union[np.ndarray, Sequence[int]],
    ) -> float:
        """
        Compute Jaccard similarity coefficient (Intersection over Union)
        for two binary vectors: |A ∩ B| / |A ∪ B|.
        """
        a = np.asarray(vec_a, dtype=bool).ravel()
        b = np.asarray(vec_b, dtype=bool).ravel()
        intersection = np.sum(a & b)
        union = np.sum(a | b)
        if union == 0:
            return 0.0
        return float(round(intersection / union, 4))

