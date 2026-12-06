from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict, field_validator


class SessionParticipantInfo(BaseModel):
    id: int
    name: str
    email: str
    avatar_url: Optional[str] = None
    bio: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class LearningSessionCreate(BaseModel):
    connection_id: Optional[int] = Field(
        None,
        description="ID of the accepted connection request between the two users.",
    )
    partner_id: Optional[int] = Field(
        None,
        description="Convenience: User ID of the accepted connection partner.",
    )
    title: str = Field(
        ...,
        min_length=2,
        max_length=200,
        description="Session title (e.g. 'React Hooks Mentoring')",
    )
    skill_name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Specific skill being learned or taught (e.g. 'React')",
    )
    description: Optional[str] = Field(
        None,
        max_length=2000,
        description="Agenda, topics to cover, or notes for the session",
    )
    scheduled_at: Optional[datetime] = Field(
        None,
        description="ISO 8601 scheduled date & time for the session",
    )

    @field_validator("title", "skill_name")
    @classmethod
    def clean_text(cls, v: str) -> str:
        trimmed = v.strip()
        if not trimmed:
            raise ValueError("Field cannot be empty or only whitespace.")
        return trimmed

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed if trimmed else None
        return None


class LearningSessionUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=2, max_length=200)
    skill_name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=2000)
    scheduled_at: Optional[datetime] = None


class LearningSessionResponse(BaseModel):
    id: int
    connection_id: int
    created_by: int
    recipient_id: int
    title: str
    skill_name: str
    description: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    room_name: str
    status: str
    can_join: bool
    creator: SessionParticipantInfo
    partner: SessionParticipantInfo
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LearningSessionJoinResponse(BaseModel):
    session_id: int
    room_name: str
    domain: str
    meeting_url: str
    title: str
    skill_name: str
    status: str
    user_info: dict
    partner_info: SessionParticipantInfo

    model_config = ConfigDict(from_attributes=True)
