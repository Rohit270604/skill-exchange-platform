from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.models.connection import ConnectionRequest, ConnectionStatus
from app.models.user import User
from app.schemas.connection import ConnectionRequestCreate


class ConnectionService:

    @staticmethod
    def get_connection_by_id(db: Session, connection_id: int) -> Optional[ConnectionRequest]:
        if connection_id <= 0:
            return None
        return db.query(ConnectionRequest).filter(ConnectionRequest.id == connection_id).first()

    @staticmethod
    def create_connection_request(
        db: Session,
        sender: User,
        data: ConnectionRequestCreate,
    ) -> dict:
        if sender.id == data.receiver_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot send a connection request to yourself.",
            )

        if getattr(sender, "is_blocked", False) or getattr(sender, "role", None) == "blocked":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is blocked. You cannot send connection requests.",
            )

        receiver = db.query(User).filter(User.id == data.receiver_id).first()
        if not receiver:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Receiver user not found.",
            )

        if not receiver.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot send connection request: Target user is inactive.",
            )

        if getattr(receiver, "is_blocked", False) or getattr(receiver, "role", None) == "blocked":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot send connection request: Target user is blocked.",
            )

        pair_filter = or_(
            and_(ConnectionRequest.sender_id == sender.id, ConnectionRequest.receiver_id == data.receiver_id),
            and_(ConnectionRequest.sender_id == data.receiver_id, ConnectionRequest.receiver_id == sender.id),
        )
        existing = (
            db.query(ConnectionRequest)
            .filter(
                pair_filter,
                ConnectionRequest.status.in_([ConnectionStatus.PENDING.value, ConnectionStatus.ACCEPTED.value]),
            )
            .first()
        )
        if existing:
            if existing.status == ConnectionStatus.PENDING.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="A pending connection request already exists between these users.",
                )
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You are already connected with this user.",
            )

        req = ConnectionRequest(
            sender_id=sender.id,
            receiver_id=data.receiver_id,
            message=data.message,
            status=ConnectionStatus.PENDING.value,
        )
        db.add(req)
        db.commit()
        db.refresh(req)

        return ConnectionService.format_connection_response(db, req)

    @staticmethod
    def get_received_connections(
        db: Session,
        user_id: int,
        status_filter: Optional[str] = None,
    ) -> list[dict]:
        query = db.query(ConnectionRequest).filter(ConnectionRequest.receiver_id == user_id)
        if status_filter:
            cleaned = status_filter.lower().strip()
            if cleaned in ConnectionStatus.values():
                query = query.filter(ConnectionRequest.status == cleaned)

        requests = query.order_by(ConnectionRequest.created_at.desc()).all()
        return [ConnectionService.format_connection_response(db, r) for r in requests]

    @staticmethod
    def get_sent_connections(
        db: Session,
        user_id: int,
        status_filter: Optional[str] = None,
    ) -> list[dict]:
        query = db.query(ConnectionRequest).filter(ConnectionRequest.sender_id == user_id)
        if status_filter:
            cleaned = status_filter.lower().strip()
            if cleaned in ConnectionStatus.values():
                query = query.filter(ConnectionRequest.status == cleaned)

        requests = query.order_by(ConnectionRequest.created_at.desc()).all()
        return [ConnectionService.format_connection_response(db, r) for r in requests]

    @staticmethod
    def _get_and_validate_for_receiver(db: Session, connection_id: int, current_user_id: int, action_verb: str) -> ConnectionRequest:
        if connection_id <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid connection request ID.")

        req = ConnectionService.get_connection_by_id(db, connection_id)
        if not req:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection request not found.")

        if current_user_id == req.sender_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Only the receiver can {action_verb} a connection request.",
            )
        if current_user_id != req.receiver_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this connection request.",
            )

        return req

    @staticmethod
    def accept_connection_request(
        db: Session,
        connection_id: int,
        current_user_id: int,
    ) -> dict:
        req = ConnectionService._get_and_validate_for_receiver(db, connection_id, current_user_id, "accept")

        if req.status == ConnectionStatus.ACCEPTED.value:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Connection request is already accepted.")
        if req.status != ConnectionStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot accept request with status '{req.status}'. Only pending requests can be accepted.",
            )

        req.status = ConnectionStatus.ACCEPTED.value
        db.commit()
        db.refresh(req)

        return ConnectionService.format_connection_response(db, req)

    @staticmethod
    def reject_connection_request(
        db: Session,
        connection_id: int,
        current_user_id: int,
    ) -> dict:
        req = ConnectionService._get_and_validate_for_receiver(db, connection_id, current_user_id, "reject")

        if req.status == ConnectionStatus.REJECTED.value:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Connection request is already rejected.")
        if req.status != ConnectionStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot reject request with status '{req.status}'. Only pending requests can be rejected.",
            )

        req.status = ConnectionStatus.REJECTED.value
        db.commit()
        db.refresh(req)

        return ConnectionService.format_connection_response(db, req)

    @staticmethod
    def cancel_connection_request(
        db: Session,
        connection_id: int,
        current_user_id: int,
        permanent: bool = False,
    ) -> dict:
        if connection_id <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid connection request ID.")

        req = ConnectionService.get_connection_by_id(db, connection_id)
        if not req:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Connection request not found.")

        if current_user_id == req.receiver_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the sender can cancel a pending connection request.",
            )
        if current_user_id != req.sender_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this connection request.",
            )

        if req.status != ConnectionStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only pending connection requests can be cancelled.",
            )

        if permanent:
            db.delete(req)
            db.commit()
            return {
                "message": "Connection request permanently deleted.",
                "id": connection_id,
                "status": "deleted",
            }

        req.status = ConnectionStatus.CANCELLED.value
        db.commit()
        return {
            "message": "Connection request cancelled successfully.",
            "id": req.id,
            "status": ConnectionStatus.CANCELLED.value,
        }

    @staticmethod
    def format_connection_response(db: Session, req: ConnectionRequest) -> dict:
        sender = db.query(User).filter(User.id == req.sender_id).first()
        receiver = db.query(User).filter(User.id == req.receiver_id).first()

        sender_dict = None
        if sender:
            sender_dict = {
                "id": sender.id,
                "name": sender.name,
                "email": sender.email,
                "phone": sender.phone,
                "bio": sender.bio,
                "profile_photo_url": sender.profile.profile_photo_url if sender.profile else None,
            }

        receiver_dict = None
        if receiver:
            receiver_dict = {
                "id": receiver.id,
                "name": receiver.name,
                "email": receiver.email,
                "phone": receiver.phone,
                "bio": receiver.bio,
                "profile_photo_url": receiver.profile.profile_photo_url if receiver.profile else None,
            }

        return {
            "id": req.id,
            "sender_id": req.sender_id,
            "sender_name": sender.name if sender else None,
            "sender_email": sender.email if sender else None,
            "sender": sender_dict,
            "receiver_id": req.receiver_id,
            "receiver_name": receiver.name if receiver else None,
            "receiver_email": receiver.email if receiver else None,
            "receiver": receiver_dict,
            "message": req.message,
            "status": req.status,
            "created_at": req.created_at,
            "updated_at": req.updated_at,
        }
