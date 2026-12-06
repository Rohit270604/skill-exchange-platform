from typing import Optional
from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.learning_session import (
    LearningSessionCreate,
    LearningSessionResponse,
    LearningSessionJoinResponse,
)
from app.services.learning_session_service import LearningSessionService

router = APIRouter()


@router.post("", response_model=LearningSessionResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=LearningSessionResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_learning_session(
    data: LearningSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Schedule a new video learning session with a peer.
    Requires an accepted connection between the users.
    """
    return LearningSessionService.create_learning_session(
        db=db,
        creator=current_user,
        data=data,
    )


@router.get("", response_model=list[LearningSessionResponse])
@router.get("/", response_model=list[LearningSessionResponse], include_in_schema=False)
def list_my_learning_sessions(
    status: Optional[str] = Query(None, description="Filter by status (pending, accepted, scheduled, live, completed, cancelled)"),
    type: Optional[str] = Query(None, description="Filter by view type (upcoming, incoming, sent, history)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    List all learning sessions for the authenticated user.
    Supports filtering by status or categorized view types.
    """
    return LearningSessionService.get_my_learning_sessions(
        db=db,
        user_id=current_user.id,
        status_filter=status,
        session_type=type,
    )


@router.get("/{session_id}", response_model=LearningSessionResponse)
def get_learning_session_details(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Retrieve details of a learning session.
    Only authorized participants can view session details.
    """
    return LearningSessionService.get_learning_session_by_id(
        db=db,
        session_id=session_id,
        current_user_id=current_user.id,
    )


@router.put("/{session_id}/accept", response_model=LearningSessionResponse)
def accept_learning_session(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Accept an incoming learning session request.
    Only the invited participant (recipient) can accept.
    """
    return LearningSessionService.accept_learning_session(
        db=db,
        session_id=session_id,
        current_user_id=current_user.id,
    )


@router.put("/{session_id}/reject", response_model=LearningSessionResponse)
def reject_learning_session(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Reject an incoming learning session request.
    Only the invited participant (recipient) can reject.
    """
    return LearningSessionService.reject_learning_session(
        db=db,
        session_id=session_id,
        current_user_id=current_user.id,
    )


@router.put("/{session_id}/cancel", response_model=LearningSessionResponse)
def cancel_learning_session(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Cancel a pending or scheduled learning session.
    Either participant can cancel.
    """
    return LearningSessionService.cancel_learning_session(
        db=db,
        session_id=session_id,
        current_user_id=current_user.id,
    )


@router.post("/{session_id}/join", response_model=LearningSessionJoinResponse)
def join_learning_session(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Authorize joining the video learning session room.
    Generates meeting access details and marks session as 'live'.
    Only authorized participants in 'accepted' or 'scheduled' status can join.
    """
    return LearningSessionService.authorize_and_join_session(
        db=db,
        session_id=session_id,
        current_user=current_user,
    )


@router.put("/{session_id}/complete", response_model=LearningSessionResponse)
def complete_learning_session(
    session_id: int = Path(..., ge=1, description="Learning Session ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    Mark a learning session as completed after concluding the video call.
    """
    return LearningSessionService.complete_learning_session(
        db=db,
        session_id=session_id,
        current_user_id=current_user.id,
    )
