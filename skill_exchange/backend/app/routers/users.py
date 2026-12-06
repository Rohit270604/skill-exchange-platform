from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.profile import PublicProfileResponse
from app.schemas.user import UserResponse, UserUpdate
from app.services.profile_service import ProfileService
from app.services.user_service import UserService

router = APIRouter()


@router.get("", response_model=list[UserResponse])
@router.get("/", response_model=list[UserResponse], include_in_schema=False)
def list_users(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    return UserService.get_all_users(db=db, skip=skip, limit=limit)


@router.get("/{user_id}", response_model=PublicProfileResponse)
def get_user_profile(
    user_id: int,
    db: Session = Depends(get_db),
):
    return ProfileService.get_public_user_profile(db=db, user_id=user_id)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    update_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return UserService.update_user_profile(
        db=db,
        user_id=current_user.id,
        update_data=update_data,
    )
