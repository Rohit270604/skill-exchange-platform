from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class ExchangeStatusEnum(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ExchangeRequestCreate(BaseModel):
    receiver_id: int
    offered_skill_id: Optional[int] = None
    requested_skill_id: Optional[int] = None
    message: Optional[str] = Field(default=None, max_length=500)


class ExchangeStatusUpdate(BaseModel):
    status: ExchangeStatusEnum


class ExchangeResponse(BaseModel):
    id: int
    requester_id: int
    requester_name: Optional[str] = None
    receiver_id: int
    receiver_name: Optional[str] = None
    offered_skill_id: Optional[int] = None
    offered_skill_name: Optional[str] = None
    requested_skill_id: Optional[int] = None
    requested_skill_name: Optional[str] = None
    status: str
    message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
