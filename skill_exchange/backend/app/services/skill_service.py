from typing import Any, Optional
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.skill import DEFAULT_SKILLS, Skill, UserSkill
from app.schemas.skill import (
    AdminSkillCreate,
    SkillCreate,
    SkillUpdate,
    UserSkillCreate,
)


class SkillService:

    @staticmethod
    def get_skill_by_name(db: Session, name: str) -> Optional[Skill]:
        normalized = name.strip().lower()
        return db.query(Skill).filter(func.lower(Skill.name) == normalized).first()

    @staticmethod
    def get_skill_by_id(db: Session, skill_id: int) -> Optional[Skill]:
        if skill_id <= 0:
            return None
        return db.query(Skill).filter(Skill.id == skill_id).first()

    @staticmethod
    def list_skills(
        db: Session,
        category: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 100,
    ) -> list[Skill]:
        query = db.query(Skill).filter(Skill.is_active == True)
        if category:
            query = query.filter(func.lower(Skill.category) == category.lower().strip())
        if search:
            query = query.filter(Skill.name.ilike(f"%{search.strip()}%"))
        return query.order_by(Skill.name.asc()).limit(limit).all()

    @staticmethod
    def search_skills(
        db: Session,
        query: Optional[str] = None,
        limit: int = 50,
    ) -> list[Skill]:
        q = db.query(Skill).filter(Skill.is_active == True)
        if query and query.strip():
            term = f"%{query.strip()}%"
            q = q.filter(
                Skill.name.ilike(term)
                | Skill.category.ilike(term)
                | Skill.description.ilike(term)
            )
        return q.order_by(Skill.name.asc()).limit(limit).all()

    @staticmethod
    def get_categories(db: Session) -> list[str]:
        results = (
            db.query(Skill.category)
            .filter(Skill.is_active == True, Skill.category.isnot(None))
            .distinct()
            .all()
        )
        categories = sorted({c[0].strip() for c in results if c[0] and c[0].strip()})
        if not categories:
            categories = sorted({s["category"] for s in DEFAULT_SKILLS if s.get("category")})
        return categories

    @staticmethod
    def create_skill(db: Session, skill_data: SkillCreate) -> Skill:
        clean_name = skill_data.name.strip().title()
        if SkillService.get_skill_by_name(db, clean_name):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Skill '{clean_name}' already exists in catalog.",
            )

        new_skill = Skill(
            name=clean_name,
            category=skill_data.category.strip() if skill_data.category else "General",
            description=skill_data.description.strip() if skill_data.description else None,
        )
        db.add(new_skill)
        db.commit()
        db.refresh(new_skill)
        return new_skill

    @staticmethod
    def add_user_skill(db: Session, user_id: int, input_data: UserSkillCreate) -> UserSkill:
        skill_id = input_data.skill_id
        if not skill_id and input_data.skill_name:
            clean_name = input_data.skill_name.strip().title()
            skill = SkillService.get_skill_by_name(db, clean_name)
            if not skill:
                skill = Skill(name=clean_name, category="General")
                db.add(skill)
                db.commit()
                db.refresh(skill)
            skill_id = skill.id

        if not skill_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either 'skill_id' or 'skill_name' must be provided.",
            )

        if skill_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid skill ID. Must be a positive integer.",
            )

        skill = SkillService.get_skill_by_id(db, skill_id)
        if not skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Skill with ID {skill_id} not found.",
            )

        target_types = ["offered", "known"] if input_data.skill_type.value in ["offered", "known"] else ["wanted"]
        existing = (
            db.query(UserSkill)
            .filter(
                UserSkill.user_id == user_id,
                UserSkill.skill_id == skill_id,
                UserSkill.skill_type.in_(target_types),
            )
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"You have already added this skill to your {input_data.skill_type.value} list.",
            )

        user_skill = UserSkill(
            user_id=user_id,
            skill_id=skill_id,
            skill_type=input_data.skill_type.value,
            proficiency_level=input_data.proficiency_level or "Intermediate",
            notes=input_data.notes.strip() if input_data.notes else None,
        )
        db.add(user_skill)
        db.commit()
        db.refresh(user_skill)
        return user_skill

    @staticmethod
    def get_user_skills(db: Session, user_id: int) -> dict[str, list]:
        rows = (
            db.query(UserSkill, Skill)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .filter(UserSkill.user_id == user_id)
            .all()
        )

        offered, wanted = [], []
        for us, sk in rows:
            item = {
                "id": us.id,
                "user_id": us.user_id,
                "skill_id": sk.id,
                "skill_name": sk.name,
                "skill_category": sk.category,
                "skill_type": us.skill_type,
                "proficiency_level": us.proficiency_level,
                "notes": us.notes,
                "created_at": us.created_at,
            }
            if us.skill_type in ("offered", "known"):
                offered.append(item)
            else:
                wanted.append(item)

        return {"offered_skills": offered, "wanted_skills": wanted}

    @staticmethod
    def remove_user_skill(db: Session, user_id: int, user_skill_id: int) -> bool:
        user_skill = (
            db.query(UserSkill)
            .filter(UserSkill.id == user_skill_id, UserSkill.user_id == user_id)
            .first()
        )
        if not user_skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User skill not found or does not belong to you.",
            )

        db.delete(user_skill)
        db.commit()
        return True

    @staticmethod
    def _add_or_create_user_skill(
        db: Session,
        user_id: int,
        target_type: str,
        skill_id: Optional[int] = None,
        skill_name: Optional[str] = None,
        proficiency_level: Optional[str] = None,
        notes: Optional[str] = None,
    ) -> UserSkill:
        if not skill_id and not skill_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either 'skill_id' or 'skill_name' must be provided.",
            )

        if skill_id is not None:
            if skill_id <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid skill ID. Must be a positive integer.",
                )
            skill = SkillService.get_skill_by_id(db, skill_id)
            if not skill:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Skill with ID {skill_id} not found.",
                )
        else:
            clean_name = skill_name.strip().title() if skill_name else ""
            if not clean_name:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Skill name cannot be empty.",
                )
            skill = SkillService.get_skill_by_name(db, clean_name)
            if not skill:
                skill = Skill(name=clean_name, category="General")
                db.add(skill)
                db.commit()
                db.refresh(skill)

        target_types = ["offered", "known"] if target_type in ("offered", "known") else ["wanted"]
        existing = (
            db.query(UserSkill)
            .filter(
                UserSkill.user_id == user_id,
                UserSkill.skill_id == skill.id,
                UserSkill.skill_type.in_(target_types),
            )
            .first()
        )
        if existing:
            label = "known" if target_type in ("offered", "known") else "wanted"
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"You have already added '{skill.name}' to your {label} skills.",
            )

        default_level = "Intermediate" if target_type in ("offered", "known") else "Beginner"
        user_skill = UserSkill(
            user_id=user_id,
            skill_id=skill.id,
            skill_type=target_type,
            proficiency_level=proficiency_level or default_level,
            notes=notes.strip() if notes else None,
        )
        db.add(user_skill)
        db.commit()
        db.refresh(user_skill)
        return user_skill

    @staticmethod
    def _remove_user_skill_by_type(
        db: Session,
        user_id: int,
        skill_id: int,
        target_types: list[str],
        type_label: str,
    ) -> Skill:
        if skill_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid skill ID. Must be a positive integer.",
            )

        skill = SkillService.get_skill_by_id(db, skill_id)
        user_skill = None

        if skill:
            user_skill = (
                db.query(UserSkill)
                .filter(
                    UserSkill.user_id == user_id,
                    UserSkill.skill_id == skill.id,
                    UserSkill.skill_type.in_(target_types),
                )
                .first()
            )

        if not user_skill:
            user_skill = (
                db.query(UserSkill)
                .filter(
                    UserSkill.id == skill_id,
                    UserSkill.user_id == user_id,
                    UserSkill.skill_type.in_(target_types),
                )
                .first()
            )
            if user_skill:
                skill = SkillService.get_skill_by_id(db, user_skill.skill_id)

        if not skill and not user_skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Skill with ID {skill_id} not found.",
            )

        if not user_skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Skill '{skill.name}' is not in your {type_label} skills list.",
            )

        db.delete(user_skill)
        db.commit()
        return skill

    @staticmethod
    def add_known_skill(
        db: Session,
        user_id: int,
        skill_id: Optional[int] = None,
        skill_name: Optional[str] = None,
        proficiency_level: Optional[str] = "Intermediate",
        notes: Optional[str] = None,
    ) -> UserSkill:
        return SkillService._add_or_create_user_skill(
            db, user_id, "known", skill_id, skill_name, proficiency_level, notes
        )

    @staticmethod
    def remove_known_skill(db: Session, user_id: int, skill_id: int) -> Skill:
        return SkillService._remove_user_skill_by_type(
            db, user_id, skill_id, ["offered", "known"], "known"
        )

    @staticmethod
    def add_wanted_skill(
        db: Session,
        user_id: int,
        skill_id: Optional[int] = None,
        skill_name: Optional[str] = None,
        proficiency_level: Optional[str] = "Beginner",
        notes: Optional[str] = None,
    ) -> UserSkill:
        return SkillService._add_or_create_user_skill(
            db, user_id, "wanted", skill_id, skill_name, proficiency_level, notes
        )

    @staticmethod
    def remove_wanted_skill(db: Session, user_id: int, skill_id: int) -> Skill:
        return SkillService._remove_user_skill_by_type(
            db, user_id, skill_id, ["wanted"], "wanted"
        )

    @staticmethod
    def admin_create_skill(db: Session, skill_data: AdminSkillCreate) -> Skill:
        clean_name = skill_data.name.strip().title()
        if not clean_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Skill name cannot be empty.",
            )

        if SkillService.get_skill_by_name(db, clean_name):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Skill '{clean_name}' already exists in catalog.",
            )

        new_skill = Skill(
            name=clean_name,
            category=skill_data.category.strip() if skill_data.category else "General",
            description=skill_data.description.strip() if skill_data.description else None,
            is_active=skill_data.is_active if skill_data.is_active is not None else True,
        )
        db.add(new_skill)
        db.commit()
        db.refresh(new_skill)
        return new_skill

    @staticmethod
    def admin_update_skill(db: Session, skill_id: int, update_data: SkillUpdate) -> Skill:
        if skill_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid skill ID. Must be a positive integer.",
            )

        skill = db.query(Skill).filter(Skill.id == skill_id).first()
        if not skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Skill with ID {skill_id} not found.",
            )

        if update_data.name is not None:
            clean_name = update_data.name.strip().title()
            if not clean_name:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Skill name cannot be empty.",
                )
            conflict = (
                db.query(Skill)
                .filter(
                    func.lower(Skill.name) == clean_name.lower(),
                    Skill.id != skill_id,
                )
                .first()
            )
            if conflict:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Another skill named '{clean_name}' already exists.",
                )
            skill.name = clean_name

        if update_data.category is not None:
            skill.category = update_data.category.strip().title() if update_data.category.strip() else "General"

        if update_data.description is not None:
            skill.description = update_data.description.strip() if update_data.description.strip() else None

        if update_data.is_active is not None:
            skill.is_active = update_data.is_active

        db.commit()
        db.refresh(skill)
        return skill

    @staticmethod
    def admin_delete_or_deactivate_skill(
        db: Session,
        skill_id: int,
        deactivate_only: bool = True,
    ) -> dict[str, Any]:
        if skill_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid skill ID. Must be a positive integer.",
            )

        skill = db.query(Skill).filter(Skill.id == skill_id).first()
        if not skill:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Skill with ID {skill_id} not found.",
            )

        user_skills_count = db.query(UserSkill).filter(UserSkill.skill_id == skill_id).count()

        if deactivate_only or user_skills_count > 0:
            skill.is_active = False
            db.commit()
            db.refresh(skill)
            msg = (
                f"Skill '{skill.name}' deactivated successfully."
                if user_skills_count == 0
                else f"Skill '{skill.name}' was deactivated to preserve {user_skills_count} user relationships."
            )
            return {
                "message": msg,
                "skill_id": skill.id,
                "is_active": False,
            }

        skill_name = skill.name
        db.delete(skill)
        db.commit()
        return {
            "message": f"Skill '{skill_name}' was permanently deleted.",
            "skill_id": skill_id,
            "is_active": False,
        }

    @staticmethod
    def admin_list_skills(db: Session, limit: int = 200) -> list[Skill]:
        return db.query(Skill).order_by(Skill.name.asc()).limit(limit).all()
