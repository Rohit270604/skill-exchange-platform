from typing import Optional
from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.connection import ConnectionRequestCreate, ConnectionResponse
from app.services.connection_service import ConnectionService

router = APIRouter()


@router.post("", response_model=ConnectionResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ConnectionResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def send_connection_request(
    data: ConnectionRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.create_connection_request(
        db=db,
        sender=current_user,
        data=data,
    )


@router.get("/received", response_model=list[ConnectionResponse])
def get_received_connections(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.get_received_connections(
        db=db,
        user_id=current_user.id,
        status_filter=status_filter,
    )


@router.get("/sent", response_model=list[ConnectionResponse])
def get_sent_connections(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.get_sent_connections(
        db=db,
        user_id=current_user.id,
        status_filter=status_filter,
    )


@router.put("/{id}/accept", response_model=ConnectionResponse)
@router.patch("/{id}/accept", response_model=ConnectionResponse, include_in_schema=False)
def accept_connection_request(
    id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.accept_connection_request(
        db=db,
        connection_id=id,
        current_user_id=current_user.id,
    )


@router.put("/{id}/reject", response_model=ConnectionResponse)
@router.patch("/{id}/reject", response_model=ConnectionResponse, include_in_schema=False)
def reject_connection_request(
    id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.reject_connection_request(
        db=db,
        connection_id=id,
        current_user_id=current_user.id,
    )


@router.delete("/{id}")
def cancel_connection_request(
    id: int = Path(..., gt=0),
    permanent: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ConnectionService.cancel_connection_request(
        db=db,
        connection_id=id,
        current_user_id=current_user.id,
        permanent=permanent,
    )
