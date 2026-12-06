from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict, field_validator


class ConnectionStatusEnum(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class ConnectionRequestCreate(BaseModel):
    receiver_id: int = Field(..., gt=0, description="ID of the user to connect with")
    message: Optional[str] = Field(default=None, max_length=1000, description="Optional introduction note")

    @field_validator("receiver_id")
    @classmethod
    def validate_receiver_id(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("receiver_id must be a positive integer.")
        return v

    @field_validator("message")
    @classmethod
    def clean_message(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            trimmed = v.strip()
            return trimmed if trimmed else None
        return None


class ConnectionStatusUpdate(BaseModel):
    status: ConnectionStatusEnum


class UserSummary(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    bio: Optional[str] = None
    profile_photo_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ConnectionResponse(BaseModel):
    id: int
    sender_id: int
    sender_name: Optional[str] = None
    sender_email: Optional[str] = None
    sender: Optional[UserSummary] = None
    receiver_id: int
    receiver_name: Optional[str] = None
    receiver_email: Optional[str] = None
    receiver: Optional[UserSummary] = None
    message: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConnectionActionResponse(BaseModel):
    message: str
    id: int
    status: str
    connection: Optional[ConnectionResponse] = None

    model_config = ConfigDict(from_attributes=True)


# Aliases for schemas
ContactRequestCreate = ConnectionRequestCreate
ContactRequestResponse = ConnectionResponse
ConnectionRequestResponse = ConnectionResponse
