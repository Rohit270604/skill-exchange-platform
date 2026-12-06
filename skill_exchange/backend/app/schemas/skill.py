from datetime import datetime
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator


class SkillTypeEnum(str, Enum):
    OFFERED = "offered"
    WANTED = "wanted"
    KNOWN = "known"


class SkillCategoryEnum(str, Enum):
    PROGRAMMING = "Programming & Tech"
    DESIGN = "Design & Creative"
    LANGUAGES = "Languages & Speaking"
    MUSIC = "Music & Arts"
    BUSINESS = "Business & Marketing"
    FITNESS = "Fitness & Health"
    GENERAL = "General"


class SkillBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    category: str = Field(default="General", max_length=100)
    description: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        trimmed = v.strip()
        if not trimmed:
            raise ValueError("Skill name cannot be empty")
        return trimmed.title()


class SkillCreate(SkillBase):
    pass


class AdminSkillCreate(SkillBase):
    is_active: bool = True


class SkillUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    category: Optional[str] = Field(default=None, max_length=100)
    description: Optional[str] = Field(default=None, max_length=1000)
    is_active: Optional[bool] = Field(default=None)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            if not trimmed:
                raise ValueError("Skill name cannot be empty")
            return trimmed.title()
        return None

    @field_validator("category")
    @classmethod
    def clean_category(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed.title() if trimmed else "General"
        return None


class AdminSkillDeleteResponse(BaseModel):
    message: str
    skill_id: int
    is_active: bool


class SkillResponse(SkillBase):
    id: int
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



class UserSkillCreate(BaseModel):
    skill_name: Optional[str] = None
    skill_id: Optional[int] = None
    skill_type: SkillTypeEnum = SkillTypeEnum.OFFERED
    proficiency_level: str = "Intermediate"
    notes: Optional[str] = Field(default=None, max_length=255)


class ProfileSkillAddRequest(BaseModel):
    skill_id: Optional[int] = None
    skill_name: Optional[str] = Field(default=None, max_length=100)
    proficiency_level: Optional[str] = Field(default="Intermediate", max_length=50)
    notes: Optional[str] = Field(default=None, max_length=500)


class SkillDeleteResponse(BaseModel):
    message: str
    skill_id: int


class UserSkillResponse(BaseModel):
    id: int
    user_id: int
    skill_id: int
    skill_name: Optional[str] = None
    skill_category: Optional[str] = None
    skill_type: str
    proficiency_level: str
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MySkillsResponse(BaseModel):
    offered_skills: List[UserSkillResponse] = []
    wanted_skills: List[UserSkillResponse] = []

