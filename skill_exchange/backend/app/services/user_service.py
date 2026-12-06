from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate
from app.services.auth_service import AuthService


class UserService:

    @staticmethod
    def get_user_by_email(db: Session, email: str) -> Optional[User]:
        normalized = email.lower().strip()
        return db.query(User).filter(func.lower(User.email) == normalized).first()

    @staticmethod
    def get_user_by_id(db: Session, user_id: int) -> Optional[User]:
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def get_all_users(db: Session, skip: int = 0, limit: int = 50) -> list[User]:
        return (
            db.query(User)
            .filter(User.is_active == True)
            .order_by(User.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def update_user_profile(db: Session, user_id: int, update_data: UserUpdate) -> User:
        user = UserService.get_user_by_id(db, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found",
            )

        if update_data.name is not None:
            user.name = update_data.name.strip()
        if update_data.phone is not None:
            user.phone = update_data.phone.strip() if update_data.phone else None
        if update_data.bio is not None:
            user.bio = update_data.bio.strip() if update_data.bio else None

        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def register_user(db: Session, user_data: UserCreate) -> User:
        return AuthService.register_user(db=db, user_data=user_data)

    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> User:
        return AuthService.authenticate_user(db=db, email=email, password=password)
