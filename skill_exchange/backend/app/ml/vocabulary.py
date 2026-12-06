"""
Skill Vocabulary Management Module
----------------------------------
Provides consistent, deterministic, case-insensitive mapping between skill names
and integer indices for vector feature representations.
"""

from typing import Any, Iterable, List, Optional, Sequence, Union
from sqlalchemy.orm import Session

# Default canonical vocabulary as specified in the platform ML requirements
DEFAULT_SKILL_VOCABULARY: List[str] = [
    "Python",
    "Java",
    "SQL",
    "React",
    "Machine Learning",
    "Docker",
]


# Common shorthand aliases and synonyms
SKILL_SYNONYMS = {
    "ml": "machine learning",
    "ai": "artificial intelligence",
    "js": "javascript",
    "ts": "typescript",
    "postgres": "postgresql",
}


def normalize_skill_name(name: str) -> str:
    """
    Standardize a skill string by trimming leading/trailing whitespace,
    converting to lowercase, and mapping common acronyms (e.g., 'ML' -> 'machine learning').
    """
    if not name:
        return ""
    cleaned = " ".join(str(name).strip().lower().split())
    return SKILL_SYNONYMS.get(cleaned, cleaned)


class SkillVocabulary:
    """
    Maintains a stable, ordered vocabulary of skill names and their vector indices.

    Guarantees:
    - Consistency: A skill always maps to the exact same position index.
    - Case-Insensitivity: "python", "Python", and "PYTHON" map to the same position.
    - Determinism: The order is explicitly preserved from initialization.
    """

    def __init__(self, skills: Optional[Iterable[str]] = None):
        """
        Initialize the vocabulary. If skills is None or omitted, the default
        reference vocabulary (Python, Java, SQL, React, Machine Learning, Docker) is used.
        """
        source = list(skills) if skills is not None else list(DEFAULT_SKILL_VOCABULARY)

        self._canonical_skills: List[str] = []
        self._skill_to_index: dict[str, int] = {}
        self._index_to_skill: dict[int, str] = {}

        for item in source:
            if item is None:
                continue
            canonical = str(item).strip()
            if not canonical:
                continue
            normalized = normalize_skill_name(canonical)
            if normalized not in self._skill_to_index:
                idx = len(self._canonical_skills)
                self._canonical_skills.append(canonical)
                self._skill_to_index[normalized] = idx
                self._index_to_skill[idx] = canonical

    @property
    def skills(self) -> List[str]:
        """Ordered list of canonical skill names in the vocabulary."""
        return list(self._canonical_skills)

    @property
    def dimension(self) -> int:
        """Dimensionality of feature vectors generated with this vocabulary."""
        return len(self._canonical_skills)

    def __len__(self) -> int:
        return len(self._canonical_skills)

    def __iter__(self):
        return iter(self._canonical_skills)

    def __getitem__(self, index: int) -> str:
        return self._canonical_skills[index]

    def __contains__(self, skill: str) -> bool:
        if not skill:
            return False
        return normalize_skill_name(str(skill)) in self._skill_to_index

    def get_index(self, skill: str) -> Optional[int]:
        """
        Retrieve the 0-indexed vector position for a skill name.
        Returns None if the skill is not in the vocabulary.
        """
        if not skill:
            return None
        return self._skill_to_index.get(normalize_skill_name(str(skill)))

    def get_skill(self, index: int) -> Optional[str]:
        """Retrieve the canonical skill name corresponding to a vector index."""
        return self._index_to_skill.get(index)

    def to_dict(self) -> dict[str, Any]:
        """Export vocabulary configuration and index mappings as a dictionary."""
        return {
            "dimension": self.dimension,
            "vocabulary": list(self._canonical_skills),
            "mapping": {s: self.get_index(s) for s in self._canonical_skills},
        }

    @classmethod
    def from_db(
        cls,
        db: Session,
        include_inactive: bool = False,
        sort_alphabetical: bool = False,
    ) -> "SkillVocabulary":
        """
        Construct a vocabulary dynamically from the PostgreSQL skills table.
        Pre-seeds with canonical reference vocabulary, then appends any active DB skills.
        """
        from app.models.skill import Skill

        query = db.query(Skill)
        if not include_inactive:
            query = query.filter(Skill.is_active == True)

        if sort_alphabetical:
            skills = query.order_by(Skill.name.asc()).all()
        else:
            skills = query.order_by(Skill.id.asc()).all()

        skill_names = list(DEFAULT_SKILL_VOCABULARY)
        seen = {normalize_skill_name(s) for s in skill_names}
        for s in skills:
            if s.name and normalize_skill_name(s.name) not in seen:
                seen.add(normalize_skill_name(s.name))
                skill_names.append(s.name)

        return cls(skills=skill_names)

    @classmethod
    def default(cls) -> "SkillVocabulary":
        """Return a fresh SkillVocabulary populated with the default reference vocabulary."""
        return cls(skills=DEFAULT_SKILL_VOCABULARY)

    def copy(self) -> "SkillVocabulary":
        """Return a deep copy of the current vocabulary instance."""
        return SkillVocabulary(skills=self._canonical_skills)

    def __repr__(self) -> str:
        return f"<SkillVocabulary dimension={self.dimension} skills={self._canonical_skills}>"

