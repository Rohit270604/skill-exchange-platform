import math
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List
from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.skill import Skill, UserSkill
from app.models.connection import ConnectionRequest


class AdminService:

    @staticmethod
    def list_users(
        db: Session,
        page: int = 1,
        limit: int = 10,
        search: Optional[str] = None,
    ) -> Dict[str, Any]:
        if page < 1:
            page = 1
        if limit < 1:
            limit = 10

        query = db.query(User)

        if search:
            search_clean = search.strip().lower()
            if search_clean:
                query = query.filter(
                    or_(
                        func.lower(User.name).contains(search_clean),
                        func.lower(User.email).contains(search_clean),
                    )
                )

        total = query.count()
        total_pages = math.ceil(total / limit) if total > 0 else 0
        offset = (page - 1) * limit
        users = query.order_by(User.id.asc()).offset(offset).limit(limit).all()

        return {
            "items": users,
            "users": users,
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": total_pages,
        }

    @staticmethod
    def get_user_by_id(db: Session, user_id: int) -> User:
        if user_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID. Must be a positive integer.",
            )

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found.",
            )
        return user

    @staticmethod
    def delete_user(db: Session, user_id: int, current_admin: User) -> Dict[str, Any]:
        if user_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID. Must be a positive integer.",
            )

        if current_admin.id == user_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete your own admin account.",
            )

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found.",
            )

        db.delete(user)
        db.commit()

        return {
            "message": "User deleted successfully",
            "id": user_id,
            "user_id": user_id,
        }

    @staticmethod
    def block_user(db: Session, user_id: int, current_admin: User) -> User:
        if user_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID. Must be a positive integer.",
            )

        if current_admin.id == user_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot block your own admin account.",
            )

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found.",
            )

        user.is_blocked = True
        db.commit()
        db.refresh(user)
        user.message = "User blocked successfully."
        return user

    @staticmethod
    def unblock_user(db: Session, user_id: int, current_admin: User) -> User:
        if user_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid user ID. Must be a positive integer.",
            )

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {user_id} not found.",
            )

        user.is_blocked = False
        db.commit()
        db.refresh(user)
        user.message = "User unblocked successfully."
        return user

    @staticmethod
    def get_statistics(db: Session) -> Dict[str, Any]:
        total_users = db.query(func.count(User.id)).scalar() or 0
        active_users = (
            db.query(func.count(User.id))
            .filter(
                User.is_active.is_(True),
                User.is_blocked.is_(False),
                User.role != "blocked",
            )
            .scalar()
            or 0
        )
        blocked_users = (
            db.query(func.count(User.id))
            .filter(
                or_(
                    User.is_blocked.is_(True),
                    User.role == "blocked",
                )
            )
            .scalar()
            or 0
        )
        total_skills = db.query(func.count(Skill.id)).scalar() or 0
        total_connections = db.query(func.count(ConnectionRequest.id)).scalar() or 0
        pending_connections = (
            db.query(func.count(ConnectionRequest.id))
            .filter(ConnectionRequest.status == "pending")
            .scalar()
            or 0
        )
        accepted_connections = (
            db.query(func.count(ConnectionRequest.id))
            .filter(ConnectionRequest.status == "accepted")
            .scalar()
            or 0
        )

        return {
            "total_users": total_users,
            "active_users": active_users,
            "blocked_users": blocked_users,
            "total_skills": total_skills,
            "total_connections": total_connections,
            "pending_connection_requests": pending_connections,
            "accepted_connections": accepted_connections,
            "total_connection_requests": total_connections,
        }

    # =========================================================================
    # Admin Reports & Analytics Methods
    # =========================================================================

    @staticmethod
    def get_popular_skills(db: Session, limit: int = 10) -> List[Dict[str, Any]]:
        if limit < 1:
            limit = 10
        total_users = db.query(func.count(User.id)).scalar() or 0

        # Most offered/known skills by users
        results = (
            db.query(
                Skill.id,
                Skill.name,
                Skill.category,
                func.count(func.distinct(UserSkill.user_id)).label("user_count"),
            )
            .join(UserSkill, Skill.id == UserSkill.skill_id)
            .filter(UserSkill.skill_type.in_(["offered", "known"]))
            .group_by(Skill.id, Skill.name, Skill.category)
            .order_by(func.count(func.distinct(UserSkill.user_id)).desc(), Skill.name.asc())
            .limit(limit)
            .all()
        )

        items = []
        for r in results:
            pct = round((r.user_count / total_users * 100), 1) if total_users > 0 else 0.0
            items.append({
                "id": r.id,
                "name": r.name,
                "category": r.category,
                "user_count": r.user_count,
                "percentage": pct,
            })
        return items

    @staticmethod
    def get_learning_skills(db: Session, limit: int = 10) -> List[Dict[str, Any]]:
        if limit < 1:
            limit = 10
        total_users = db.query(func.count(User.id)).scalar() or 0

        # Most requested learning skills (wanted) by users
        results = (
            db.query(
                Skill.id,
                Skill.name,
                Skill.category,
                func.count(func.distinct(UserSkill.user_id)).label("request_count"),
            )
            .join(UserSkill, Skill.id == UserSkill.skill_id)
            .filter(UserSkill.skill_type == "wanted")
            .group_by(Skill.id, Skill.name, Skill.category)
            .order_by(func.count(func.distinct(UserSkill.user_id)).desc(), Skill.name.asc())
            .limit(limit)
            .all()
        )

        items = []
        for r in results:
            pct = round((r.request_count / total_users * 100), 1) if total_users > 0 else 0.0
            items.append({
                "id": r.id,
                "name": r.name,
                "category": r.category,
                "request_count": r.request_count,
                "user_count": r.request_count,
                "percentage": pct,
            })
        return items

    @staticmethod
    def get_skills_by_category(db: Session) -> List[Dict[str, Any]]:
        total_users = db.query(func.count(User.id)).scalar() or 0
        results = (
            db.query(
                Skill.category,
                func.count(func.distinct(UserSkill.user_id)).label("user_count"),
                func.count(func.distinct(Skill.id)).label("skill_count"),
            )
            .outerjoin(UserSkill, Skill.id == UserSkill.skill_id)
            .group_by(Skill.category)
            .order_by(func.count(func.distinct(UserSkill.user_id)).desc(), Skill.category.asc())
            .all()
        )

        items = []
        for r in results:
            pct = round((r.user_count / total_users * 100), 1) if total_users > 0 else 0.0
            items.append({
                "category": r.category,
                "user_count": r.user_count,
                "skill_count": r.skill_count,
                "percentage": pct,
            })
        return items

    @staticmethod
    def get_user_growth(db: Session, days: Optional[int] = None) -> List[Dict[str, Any]]:
        query = db.query(
            func.date(User.created_at).label("reg_date"),
            func.count(User.id).label("new_users"),
        )
        if days and days > 0:
            cutoff = datetime.now(timezone.utc) - timedelta(days=days)
            query = query.filter(User.created_at >= cutoff)

        results = query.group_by("reg_date").order_by("reg_date").all()

        growth_items = []
        cumulative = 0
        for r in results:
            date_str = r.reg_date.isoformat() if hasattr(r.reg_date, "isoformat") else str(r.reg_date)
            cumulative += r.new_users
            growth_items.append({
                "date": date_str,
                "new_users": r.new_users,
                "total_users": cumulative,
                "cumulative_users": cumulative,
            })
        return growth_items

    @staticmethod
    def get_reports_summary(db: Session) -> Dict[str, Any]:
        total_users = db.query(func.count(User.id)).scalar() or 0
        active_users = (
            db.query(func.count(User.id))
            .filter(
                User.is_active.is_(True),
                User.is_blocked.is_(False),
                User.role != "blocked",
            )
            .scalar()
            or 0
        )
        blocked_users = (
            db.query(func.count(User.id))
            .filter(
                or_(
                    User.is_blocked.is_(True),
                    User.role == "blocked",
                )
            )
            .scalar()
            or 0
        )
        total_skills = db.query(func.count(Skill.id)).scalar() or 0
        total_connections = db.query(func.count(ConnectionRequest.id)).scalar() or 0
        pending_connections = (
            db.query(func.count(ConnectionRequest.id))
            .filter(ConnectionRequest.status == "pending")
            .scalar()
            or 0
        )
        accepted_connections = (
            db.query(func.count(ConnectionRequest.id))
            .filter(ConnectionRequest.status == "accepted")
            .scalar()
            or 0
        )

        return {
            "total_users": total_users,
            "active_users": active_users,
            "blocked_users": blocked_users,
            "total_skills": total_skills,
            "total_connections": total_connections,
            "pending_connection_requests": pending_connections,
            "accepted_connections": accepted_connections,
        }
