from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict
from app.schemas.profile import ProfileInfo


class AdminUserResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    bio: Optional[str] = None
    role: str = "user"
    is_active: bool = True
    is_blocked: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    profile: Optional[ProfileInfo] = None
    message: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class PaginatedUsersResponse(BaseModel):
    items: List[AdminUserResponse]
    users: List[AdminUserResponse]
    total: int
    page: int
    limit: int
    total_pages: int

    model_config = ConfigDict(from_attributes=True)


class AdminUserDeleteResponse(BaseModel):
    message: str
    id: int
    user_id: int


class AdminStatisticsResponse(BaseModel):
    total_users: int
    active_users: int
    blocked_users: int
    total_skills: int
    total_connections: int
    pending_connection_requests: int
    accepted_connections: Optional[int] = None
    total_connection_requests: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


# =============================================================================
# Reports Schemas
# =============================================================================

class PopularSkillItem(BaseModel):
    id: int
    name: str
    category: str
    user_count: int
    percentage: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class LearningSkillItem(BaseModel):
    id: int
    name: str
    category: str
    request_count: int
    user_count: Optional[int] = None
    percentage: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class CategoryReportItem(BaseModel):
    category: str
    user_count: int
    skill_count: int
    percentage: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)


class UserGrowthItem(BaseModel):
    date: str
    new_users: int
    total_users: int
    cumulative_users: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class ReportsSummaryResponse(BaseModel):
    total_users: int
    active_users: int
    blocked_users: int
    total_skills: int
    total_connections: int
    pending_connection_requests: int
    accepted_connections: int

    model_config = ConfigDict(from_attributes=True)
