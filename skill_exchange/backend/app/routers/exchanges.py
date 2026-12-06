from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.auth.deps import get_current_active_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.exchange import (
    ExchangeRequestCreate,
    ExchangeResponse,
    ExchangeStatusUpdate,
)
from app.services.exchange_service import ExchangeService

router = APIRouter()


@router.post("", response_model=ExchangeResponse, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=ExchangeResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_exchange(
    data: ExchangeRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ExchangeService.create_exchange_request(
        db=db,
        requester_id=current_user.id,
        data=data,
    )


@router.get("", response_model=list[ExchangeResponse])
@router.get("/", response_model=list[ExchangeResponse], include_in_schema=False)
def list_my_exchanges(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ExchangeService.get_user_exchanges(
        db=db,
        user_id=current_user.id,
        status_filter=status_filter,
    )


@router.patch("/{exchange_id}/status", response_model=ExchangeResponse)
def update_exchange_status(
    exchange_id: int,
    status_data: ExchangeStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    return ExchangeService.update_exchange_status(
        db=db,
        exchange_id=exchange_id,
        user_id=current_user.id,
        new_status=status_data.status,
    )
