from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.recommendation import RecommendationResponse
from app.services.recommendation_service import RecommendationService

router = APIRouter()


@router.get("", response_model=list[RecommendationResponse])
@router.get("/", response_model=list[RecommendationResponse], include_in_schema=False)
def get_recommendations(
    limit: int = Query(default=10, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return RecommendationService.get_recommendations(
        db=db,
        current_user_id=current_user.id,
        limit=limit,
        skip=skip,
    )
