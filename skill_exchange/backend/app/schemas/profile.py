from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, field_validator


class ProfileBase(BaseModel):
    bio: Optional[str] = Field(default=None, max_length=2000)
    profile_photo_url: Optional[str] = Field(default=None, max_length=500)
    experience_level: Optional[str] = Field(default=None, max_length=50)
    location: Optional[str] = Field(default=None, max_length=100)
    learning_goals: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("bio", "experience_level", "location", "learning_goals", "profile_photo_url")
    @classmethod
    def clean_optional_strings(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed if trimmed else None
        return None


class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    phone: Optional[str] = Field(default=None, max_length=20)
    bio: Optional[str] = Field(default=None, max_length=2000)
    profile_photo_url: Optional[str] = Field(default=None, max_length=500)
    experience_level: Optional[str] = Field(default=None, max_length=50)
    location: Optional[str] = Field(default=None, max_length=100)
    learning_goals: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            if len(trimmed) < 2:
                raise ValueError("Name must be at least 2 characters long")
            return trimmed
        return None

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed if trimmed else None
        return None

    @field_validator("bio", "experience_level", "location", "learning_goals", "profile_photo_url")
    @classmethod
    def clean_fields(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed if trimmed else None
        return None


class ProfileInfo(ProfileBase):
    id: Optional[int] = None
    user_id: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class UserProfileResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    bio: Optional[str] = None
    profile_photo_url: Optional[str] = None
    experience_level: Optional[str] = None
    location: Optional[str] = None
    learning_goals: Optional[str] = None
    role: str = "user"
    is_active: bool = True
    profile: Optional[ProfileInfo] = None
    offered_skills: List[Dict[str, Any]] = []
    wanted_skills: List[Dict[str, Any]] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class PublicUserProfile(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    bio: Optional[str] = None
    role: str = "user"
    is_active: bool = True
    profile: Optional[ProfileInfo] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class PublicProfileResponse(BaseModel):
    user: PublicUserProfile
    offered_skills: List[Dict[str, Any]] = []
    wanted_skills: List[Dict[str, Any]] = []
    profile: Optional[ProfileInfo] = None

    model_config = ConfigDict(from_attributes=True)
