"""
Machine Learning & Feature Engineering Module
---------------------------------------------
Provides skill vocabulary mapping, numerical binary feature vectorization,
and scikit-learn / NumPy representations for users in the Skill Exchange Platform.
"""

from app.ml.vocabulary import (
    SkillVocabulary,
    DEFAULT_SKILL_VOCABULARY,
    normalize_skill_name,
)
from app.ml.vectorizer import (
    SkillVectorizer,
    extract_skill_name,
)

__all__ = [
    "SkillVocabulary",
    "DEFAULT_SKILL_VOCABULARY",
    "normalize_skill_name",
    "SkillVectorizer",
    "extract_skill_name",
]

