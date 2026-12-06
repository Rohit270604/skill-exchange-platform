from fastapi import APIRouter, Depends, status, Path
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.profile import UserProfileResponse, ProfileUpdateRequest
from app.schemas.skill import (
    UserSkillResponse,
    ProfileSkillAddRequest,
    SkillDeleteResponse,
)
from app.services.profile_service import ProfileService
from app.services.skill_service import SkillService

router = APIRouter()


def _format_user_skill(user_skill, skill) -> dict:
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


@router.get("/me", response_model=UserProfileResponse)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ProfileService.get_user_full_profile(db=db, user_id=current_user.id)


@router.put("/me", response_model=UserProfileResponse)
def update_my_profile(
    update_data: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ProfileService.update_user_profile(
        db=db,
        user_id=current_user.id,
        update_data=update_data,
    )


@router.get("/me/skills/known", response_model=list[UserSkillResponse])
def get_my_known_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    skills_data = SkillService.get_user_skills(db, user_id=current_user.id)
    return skills_data["offered_skills"]


@router.post("/me/skills/known", response_model=UserSkillResponse, status_code=status.HTTP_201_CREATED)
def add_my_known_skill(
    input_data: ProfileSkillAddRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    user_skill = SkillService.add_known_skill(
        db=db,
        user_id=current_user.id,
        skill_id=input_data.skill_id,
        skill_name=input_data.skill_name,
        proficiency_level=input_data.proficiency_level,
        notes=input_data.notes,
    )
    skill = SkillService.get_skill_by_id(db, user_skill.skill_id)
    return _format_user_skill(user_skill, skill)


@router.delete("/me/skills/known/{skill_id}", response_model=SkillDeleteResponse)
def delete_my_known_skill(
    skill_id: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    skill = SkillService.remove_known_skill(
        db=db,
        user_id=current_user.id,
        skill_id=skill_id,
    )
    return {
        "message": f"Skill '{skill.name}' successfully removed from your known skills.",
        "skill_id": skill.id,
    }


@router.get("/me/skills/wanted", response_model=list[UserSkillResponse])
def get_my_wanted_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    skills_data = SkillService.get_user_skills(db, user_id=current_user.id)
    return skills_data["wanted_skills"]


@router.post("/me/skills/wanted", response_model=UserSkillResponse, status_code=status.HTTP_201_CREATED)
def add_my_wanted_skill(
    input_data: ProfileSkillAddRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    user_skill = SkillService.add_wanted_skill(
        db=db,
        user_id=current_user.id,
        skill_id=input_data.skill_id,
        skill_name=input_data.skill_name,
        proficiency_level=input_data.proficiency_level,
        notes=input_data.notes,
    )
    skill = SkillService.get_skill_by_id(db, user_skill.skill_id)
    return _format_user_skill(user_skill, skill)


@router.delete("/me/skills/wanted/{skill_id}", response_model=SkillDeleteResponse)
def delete_my_wanted_skill(
    skill_id: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    skill = SkillService.remove_wanted_skill(
        db=db,
        user_id=current_user.id,
        skill_id=skill_id,
    )
    return {
        "message": f"Skill '{skill.name}' successfully removed from your wanted skills.",
        "skill_id": skill.id,
    }
