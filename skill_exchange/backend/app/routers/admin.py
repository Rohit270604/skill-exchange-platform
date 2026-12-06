from typing import Optional
from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.auth.deps import require_admin
from app.database.session import get_db
from app.models.user import User
from app.schemas.skill import (
    AdminSkillCreate,
    AdminSkillDeleteResponse,
    SkillResponse,
    SkillUpdate,
)
from app.schemas.admin import (
    AdminUserResponse,
    PaginatedUsersResponse,
    AdminUserDeleteResponse,
    AdminStatisticsResponse,
    PopularSkillItem,
    LearningSkillItem,
    CategoryReportItem,
    UserGrowthItem,
    ReportsSummaryResponse,
)
from app.services.skill_service import SkillService
from app.services.admin_service import AdminService

router = APIRouter()


# =============================================================================
# User Management Endpoints
# =============================================================================

@router.get("/users", response_model=PaginatedUsersResponse)
@router.get("/users/", response_model=PaginatedUsersResponse, include_in_schema=False)
def admin_list_users(
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    page_size: Optional[int] = Query(None, ge=1, le=100, description="Alias for limit"),
    skip: Optional[int] = Query(None, ge=0, description="Offset for pagination"),
    search: Optional[str] = Query(None, description="Search term for name or email"),
    q: Optional[str] = Query(None, description="Alias for search query"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    eff_limit = page_size if page_size is not None else limit
    eff_search = search if search is not None else q
    eff_page = (skip // eff_limit + 1) if skip is not None else page
    return AdminService.list_users(
        db=db,
        page=eff_page,
        limit=eff_limit,
        search=eff_search,
    )


@router.get("/users/{id}", response_model=AdminUserResponse)
def admin_get_user(
    id: int = Path(..., ge=1, description="User ID"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return AdminService.get_user_by_id(db=db, user_id=id)


@router.delete("/users/{id}", response_model=AdminUserDeleteResponse)
def admin_delete_user(
    id: int = Path(..., ge=1, description="User ID"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return AdminService.delete_user(db=db, user_id=id, current_admin=admin)


@router.put("/users/{id}/block", response_model=AdminUserResponse)
def admin_block_user(
    id: int = Path(..., ge=1, description="User ID"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return AdminService.block_user(db=db, user_id=id, current_admin=admin)


@router.put("/users/{id}/unblock", response_model=AdminUserResponse)
def admin_unblock_user(
    id: int = Path(..., ge=1, description="User ID"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return AdminService.unblock_user(db=db, user_id=id, current_admin=admin)


# =============================================================================
# Platform Statistics Endpoint
# =============================================================================

@router.get("/statistics", response_model=AdminStatisticsResponse)
@router.get("/statistics/", response_model=AdminStatisticsResponse, include_in_schema=False)
def admin_get_statistics(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return AdminService.get_statistics(db=db)


# =============================================================================
# Master Skill Catalog Endpoints (Existing)
# =============================================================================

@router.post("/skills", response_model=SkillResponse, status_code=status.HTTP_201_CREATED)
def admin_create_skill(
    skill_data: AdminSkillCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return SkillService.admin_create_skill(db=db, skill_data=skill_data)


@router.put("/skills/{skill_id}", response_model=SkillResponse)
def admin_update_skill(
    skill_id: int = Path(..., ge=1),
    update_data: SkillUpdate = ...,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return SkillService.admin_update_skill(db=db, skill_id=skill_id, update_data=update_data)


@router.delete("/skills/{skill_id}", response_model=AdminSkillDeleteResponse)
def admin_delete_skill(
    skill_id: int = Path(..., ge=1),
    deactivate_only: bool = Query(True),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return SkillService.admin_delete_or_deactivate_skill(
        db=db,
        skill_id=skill_id,
        deactivate_only=deactivate_only,
    )


@router.get("/skills", response_model=list[SkillResponse])
def admin_list_skills(
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    return SkillService.admin_list_skills(db=db, limit=limit)


# =============================================================================
# Reports and Analytics Endpoints
# =============================================================================

@router.get("/reports/popular-skills", response_model=list[PopularSkillItem])
@router.get("/reports/popular-skills/", response_model=list[PopularSkillItem], include_in_schema=False)
def admin_get_popular_skills(
    limit: int = Query(10, ge=1, le=100, description="Number of popular skills to return"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get the most popular skills (offered/known) across users with counts and percentages."""
    return AdminService.get_popular_skills(db=db, limit=limit)


@router.get("/reports/learning-skills", response_model=list[LearningSkillItem])
@router.get("/reports/learning-skills/", response_model=list[LearningSkillItem], include_in_schema=False)
def admin_get_learning_skills(
    limit: int = Query(10, ge=1, le=100, description="Number of learning skills to return"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get the most requested learning skills (wanted) across users."""
    return AdminService.get_learning_skills(db=db, limit=limit)


@router.get("/reports/user-growth", response_model=list[UserGrowthItem])
@router.get("/reports/user-growth/", response_model=list[UserGrowthItem], include_in_schema=False)
def admin_get_user_growth(
    days: Optional[int] = Query(None, ge=1, description="Number of recent days to include; defaults to full history"),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get user registration growth over time (daily new users and cumulative count)."""
    return AdminService.get_user_growth(db=db, days=days)


@router.get("/reports/skills-by-category", response_model=list[CategoryReportItem])
@router.get("/reports/skills-by-category/", response_model=list[CategoryReportItem], include_in_schema=False)
def admin_get_skills_by_category(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get distribution of users and skills by skill category."""
    return AdminService.get_skills_by_category(db=db)


@router.get("/reports/summary", response_model=ReportsSummaryResponse)
@router.get("/reports/summary/", response_model=ReportsSummaryResponse, include_in_schema=False)
def admin_get_reports_summary(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Get consolidated platform metrics: users, skills, total connections, and pending requests."""
    return AdminService.get_reports_summary(db=db)

