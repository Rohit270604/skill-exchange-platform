from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Path, Query, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.skill import (
    MySkillsResponse,
    SkillCreate,
    SkillResponse,
    UserSkillCreate,
    UserSkillResponse,
)
from app.services.skill_service import SkillService

router = APIRouter()


@router.get("", response_model=list[SkillResponse])
@router.get("/", response_model=list[SkillResponse], include_in_schema=False)
def browse_skills(
    category: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    return SkillService.list_skills(db=db, category=category, search=search, limit=limit)


@router.get("/search", response_model=list[SkillResponse])
def search_skills(
    q: Optional[str] = Query(default=""),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    return SkillService.search_skills(db=db, query=q, limit=limit)


@router.get("/categories", response_model=list[str])
def get_skill_categories(db: Session = Depends(get_db)):
    return SkillService.get_categories(db=db)


@router.get("/my-skills", response_model=MySkillsResponse)
def get_my_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return SkillService.get_user_skills(db=db, user_id=current_user.id)


@router.post("/my-skills", response_model=UserSkillResponse, status_code=status.HTTP_201_CREATED)
def add_my_skill(
    input_data: UserSkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    user_skill = SkillService.add_user_skill(
        db=db,
        user_id=current_user.id,
        input_data=input_data,
    )
    skill = SkillService.get_skill_by_id(db, user_skill.skill_id)

    return {
        "id": user_skill.id,
        "user_id": user_skill.user_id,
        "skill_id": user_skill.skill_id,
        "skill_name": skill.name if skill else None,
        "skill_category": skill.category if skill else None,
        "skill_type": user_skill.skill_type,
        "proficiency_level": user_skill.proficiency_level,
        "notes": user_skill.notes,
        "created_at": user_skill.created_at,
    }


@router.delete("/my-skills/{user_skill_id}", status_code=status.HTTP_200_OK)
def remove_my_skill(
    user_skill_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    SkillService.remove_user_skill(
        db=db,
        user_id=current_user.id,
        user_skill_id=user_skill_id,
    )
    return {"message": "Skill successfully removed from your profile."}


@router.post("", response_model=SkillResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=SkillResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_skill(
    skill_data: SkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return SkillService.create_skill(db=db, skill_data=skill_data)


@router.get("/{skill_id}", response_model=SkillResponse)
def get_skill_by_id(
    skill_id: int = Path(..., ge=1),
    db: Session = Depends(get_db),
):
    skill = SkillService.get_skill_by_id(db=db, skill_id=skill_id)
    if not skill:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Skill with ID {skill_id} not found.",
        )
    return skill
