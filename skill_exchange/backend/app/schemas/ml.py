"""
Pydantic Schemas for Machine Learning Feature Vectors
"""

from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class SkillVocabularyResponse(BaseModel):
    dimension: int = Field(..., description="Vocabulary feature length")
    vocabulary: List[str] = Field(..., description="Ordered list of canonical skills")
    mapping: Dict[str, Optional[int]] = Field(..., description="Skill to index map")

    model_config = ConfigDict(from_attributes=True)


class UserSkillVectorResponse(BaseModel):
    user_id: Optional[int] = Field(None, description="User identifier")
    user_name: Optional[str] = Field(None, description="User display name")
    known_skills: List[str] = Field(default_factory=list, description="Raw known skills")
    wanted_skills: List[str] = Field(default_factory=list, description="Raw wanted skills")
    known_vector: List[int] = Field(..., description="Binary vector for known skills")
    wanted_vector: List[int] = Field(..., description="Binary vector for wanted skills")
    vocabulary: List[str] = Field(..., description="Reference vocabulary used")
    dimension: int = Field(..., description="Vector dimensionality")

    model_config = ConfigDict(from_attributes=True)


class VectorSimilarityResponse(BaseModel):
    overlapping_count: int
    overlapping_skills: List[str]
    total_wanted: int
    match_percentage: float
    cosine_similarity: float
    jaccard_similarity: float

    model_config = ConfigDict(from_attributes=True)

