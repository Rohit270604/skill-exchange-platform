from typing import Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.profile import Profile
from app.models.user import User
from app.schemas.profile import ProfileUpdateRequest
from app.services.skill_service import SkillService


class ProfileService:

    @staticmethod
    def get_or_create_profile(db: Session, user_id: int) -> Profile:
        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        if not profile:
            user = db.query(User).filter(User.id == user_id).first()
            profile = Profile(user_id=user_id, bio=user.bio if user else None)
            db.add(profile)
            db.commit()
            db.refresh(profile)
        return profile

    @staticmethod
    def get_user_full_profile(db: Session, user_id: int) -> dict[str, Any]:
        user = db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found or inactive",
            )

        profile = ProfileService.get_or_create_profile(db, user_id=user.id)
        skills = SkillService.get_user_skills(db, user_id=user.id)
        effective_bio = profile.bio if profile.bio is not None else user.bio

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone,
            "bio": effective_bio,
            "profile_photo_url": profile.profile_photo_url,
            "experience_level": profile.experience_level,
            "location": profile.location,
            "learning_goals": profile.learning_goals,
            "role": user.role,
            "is_active": user.is_active,
            "profile": profile.to_dict(),
            "offered_skills": skills["offered_skills"],
            "wanted_skills": skills["wanted_skills"],
            "created_at": user.created_at,
            "updated_at": user.updated_at,
        }

    @staticmethod
    def update_user_profile(
        db: Session,
        user_id: int,
        update_data: ProfileUpdateRequest,
    ) -> dict[str, Any]:
        user = db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found or inactive",
            )

        profile = ProfileService.get_or_create_profile(db, user_id=user.id)

        if update_data.name is not None:
            user.name = update_data.name.strip()
        if update_data.phone is not None:
            user.phone = update_data.phone.strip() if update_data.phone else None
        if update_data.bio is not None:
            bio_val = update_data.bio.strip() if update_data.bio else None
            user.bio = bio_val
            profile.bio = bio_val

        for field in ("profile_photo_url", "experience_level", "location", "learning_goals"):
            val = getattr(update_data, field, None)
            if val is not None:
                setattr(profile, field, val.strip() if val else None)

        db.commit()
        db.refresh(user)
        db.refresh(profile)

        return ProfileService.get_user_full_profile(db, user_id=user.id)

    @staticmethod
    def get_public_user_profile(db: Session, user_id: int) -> dict[str, Any]:
        user = db.query(User).filter(User.id == user_id).first()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found or inactive",
            )

        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        skills = SkillService.get_user_skills(db, user_id=user_id)
        effective_bio = profile.bio if (profile and profile.bio is not None) else user.bio
        profile_dict = profile.to_dict() if profile else None

        return {
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "phone": user.phone,
                "bio": effective_bio,
                "role": user.role,
                "is_active": user.is_active,
                "profile": profile_dict,
                "created_at": user.created_at,
                "updated_at": user.updated_at,
            },
            "offered_skills": skills["offered_skills"],
            "wanted_skills": skills["wanted_skills"],
            "profile": profile_dict,
        }
