from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.exchange import SkillExchange
from app.models.skill import Skill
from app.models.user import User
from app.schemas.exchange import ExchangeRequestCreate, ExchangeStatusEnum


class ExchangeService:

    @staticmethod
    def get_exchange_by_id(db: Session, exchange_id: int) -> Optional[SkillExchange]:
        return db.query(SkillExchange).filter(SkillExchange.id == exchange_id).first()

    @staticmethod
    def create_exchange_request(
        db: Session,
        requester_id: int,
        data: ExchangeRequestCreate,
    ) -> dict:
        if requester_id == data.receiver_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot create a skill exchange request with yourself.",
            )

        receiver = db.query(User).filter(User.id == data.receiver_id).first()
        if not receiver:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Receiver user not found.",
            )

        exchange = SkillExchange(
            requester_id=requester_id,
            receiver_id=data.receiver_id,
            offered_skill_id=data.offered_skill_id,
            requested_skill_id=data.requested_skill_id,
            status=ExchangeStatusEnum.PENDING.value,
            message=data.message.strip() if data.message else None,
        )
        db.add(exchange)
        db.commit()
        db.refresh(exchange)

        return ExchangeService.format_exchange_response(db, exchange)

    @staticmethod
    def get_user_exchanges(
        db: Session,
        user_id: int,
        status_filter: Optional[str] = None,
    ) -> list[dict]:
        query = db.query(SkillExchange).filter(
            or_(
                SkillExchange.requester_id == user_id,
                SkillExchange.receiver_id == user_id,
            )
        )

        if status_filter:
            query = query.filter(SkillExchange.status == status_filter.lower().strip())

        exchanges = query.order_by(SkillExchange.created_at.desc()).all()
        return [ExchangeService.format_exchange_response(db, ex) for ex in exchanges]

    @staticmethod
    def update_exchange_status(
        db: Session,
        exchange_id: int,
        user_id: int,
        new_status: ExchangeStatusEnum,
    ) -> dict:
        exchange = ExchangeService.get_exchange_by_id(db, exchange_id)
        if not exchange:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exchange proposal not found.",
            )

        is_requester = exchange.requester_id == user_id
        is_receiver = exchange.receiver_id == user_id

        if not is_requester and not is_receiver:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this exchange proposal.",
            )

        target_status = new_status.value

        if target_status in (ExchangeStatusEnum.ACCEPTED.value, ExchangeStatusEnum.REJECTED.value):
            if not is_receiver:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the receiver of the proposal can accept or reject it.",
                )
        elif target_status == ExchangeStatusEnum.CANCELLED.value:
            if not is_requester:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the requester can cancel this proposal.",
                )
        elif target_status == ExchangeStatusEnum.COMPLETED.value:
            if exchange.status != ExchangeStatusEnum.ACCEPTED.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Only accepted exchanges can be marked as completed.",
                )

        exchange.status = target_status
        db.commit()
        db.refresh(exchange)

        return ExchangeService.format_exchange_response(db, exchange)

    @staticmethod
    def format_exchange_response(db: Session, exchange: SkillExchange) -> dict:
        requester = db.query(User).filter(User.id == exchange.requester_id).first()
        receiver = db.query(User).filter(User.id == exchange.receiver_id).first()

        offered_skill = None
        if exchange.offered_skill_id:
            offered_skill = db.query(Skill).filter(Skill.id == exchange.offered_skill_id).first()

        requested_skill = None
        if exchange.requested_skill_id:
            requested_skill = db.query(Skill).filter(Skill.id == exchange.requested_skill_id).first()

        return {
            "id": exchange.id,
            "requester_id": exchange.requester_id,
            "requester_name": requester.name if requester else None,
            "receiver_id": exchange.receiver_id,
            "receiver_name": receiver.name if receiver else None,
            "offered_skill_id": exchange.offered_skill_id,
            "offered_skill_name": offered_skill.name if offered_skill else None,
            "requested_skill_id": exchange.requested_skill_id,
            "requested_skill_name": requested_skill.name if requested_skill else None,
            "status": exchange.status,
            "message": exchange.message,
            "created_at": exchange.created_at,
            "updated_at": exchange.updated_at,
        }
