from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.profile import ProfileInfo


class DirectionalMatchDetail(BaseModel):
    skills: List[str] = Field(default_factory=list, description="Skills matching in this direction")
    count: int = Field(default=0, description="Number of matching skills")
    score: float = Field(default=0.0, description="Cosine similarity in [0.0, 1.0]")
    percentage: float = Field(default=0.0, description="Similarity percentage in [0.0, 100.0]")

    model_config = ConfigDict(from_attributes=True)


class RecommendationResponse(BaseModel):
    id: int
    user_id: int
    name: str
    email: Optional[str] = None
    bio: Optional[str] = None
    profile_photo_url: Optional[str] = None
    experience_level: Optional[str] = None
    location: Optional[str] = None
    learning_goals: Optional[str] = None
    
    profile: Optional[ProfileInfo] = None
    profile_information: Optional[ProfileInfo] = None

    matching_skills: List[str] = Field(default_factory=list)
    matching_skills_count: int = 0
    total_wanted_skills: int = 0
    
    match_score: float
    match_percentage: str = ""
    cosine_similarity: Optional[float] = Field(default=0.0, description="Cosine similarity score in [0.0, 1.0]")
    cosine_similarity_percentage: Optional[float] = Field(default=0.0, description="Cosine similarity expressed as percentage [0.0, 100.0]")

    teaching_match: Optional[DirectionalMatchDetail] = None
    learning_match: Optional[DirectionalMatchDetail] = None
    reciprocal_match: bool = False
    similarity_score: Optional[float] = Field(default=0.0, description="Combined directional cosine similarity score in [0.0, 1.0]")
    recommendation_score: Optional[float] = Field(default=0.0, description="Overall reciprocal recommendation score in [0.0, 100.0]")
    final_recommendation_score: Optional[float] = Field(default=0.0, description="Final recommendation score in [0.0, 100.0]")
    explanation: Optional[str] = ""

    recommendation_reason: str
    reason: str = ""

    model_config = ConfigDict(from_attributes=True)


class ReciprocalMatchResponse(BaseModel):
    teaching_match: DirectionalMatchDetail
    learning_match: DirectionalMatchDetail
    reciprocal_match: bool
    matching_skills: List[str]
    similarity_score: float
    recommendation_score: float
    explanation: str

    model_config = ConfigDict(from_attributes=True)
