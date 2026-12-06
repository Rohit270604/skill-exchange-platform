import secrets
import uuid
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import or_, and_
from sqlalchemy.orm import Session

from app.config import settings
from app.models.connection import ConnectionRequest, ConnectionStatus
from app.models.learning_session import LearningSession, LearningSessionStatus
from app.models.user import User
from app.schemas.learning_session import (
    LearningSessionCreate,
    SessionParticipantInfo,
)


class LearningSessionService:

    @staticmethod
    def generate_unique_room_name(db: Session) -> str:
        """
        Generate a cryptographically unpredictable and unique room name for Jitsi Meet.
        Example: 'SkillExchange_a7b2c9df_4e1a0b3f8c'
        """
        for _ in range(10):
            token = secrets.token_hex(8)
            short_id = uuid.uuid4().hex[:6]
            room = f"SkillExchange_{short_id}_{token}"
            exists = db.query(LearningSession).filter(LearningSession.room_name == room).first()
            if not exists:
                return room
        return f"SkillExchange_{uuid.uuid4().hex}_{secrets.token_hex(12)}"

    @staticmethod
    def _get_participant_info(user: Optional[User]) -> SessionParticipantInfo:
        if not user:
            return SessionParticipantInfo(
                id=0,
                name="Unknown Member",
                email="unknown@example.com",
                avatar_url=None,
                bio=None,
            )
        photo_url = user.profile.profile_photo_url if user.profile else None
        bio_val = user.profile.bio if (user.profile and user.profile.bio) else user.bio
        return SessionParticipantInfo(
            id=user.id,
            name=user.name,
            email=user.email,
            avatar_url=photo_url,
            bio=bio_val,
        )

    @classmethod
    def format_session_response(cls, db: Session, session: LearningSession, current_user_id: int) -> dict:
        conn = session.connection
        if not conn:
            conn = db.query(ConnectionRequest).filter(ConnectionRequest.id == session.connection_id).first()

        creator = db.query(User).filter(User.id == session.created_by).first()

        partner_id = session.get_partner_id(current_user_id)
        partner = db.query(User).filter(User.id == partner_id).first() if partner_id else None

        recipient_id = session.get_recipient_id()

        return {
            "id": session.id,
            "connection_id": session.connection_id,
            "created_by": session.created_by,
            "recipient_id": recipient_id or (conn.receiver_id if conn else 0),
            "title": session.title,
            "skill_name": session.skill_name,
            "description": session.description,
            "scheduled_at": session.scheduled_at,
            "room_name": session.room_name,
            "status": session.status,
            "can_join": session.can_join,
            "creator": cls._get_participant_info(creator),
            "partner": cls._get_participant_info(partner),
            "created_at": session.created_at,
            "updated_at": session.updated_at,
        }

    @classmethod
    def create_learning_session(
        cls,
        db: Session,
        creator: User,
        data: LearningSessionCreate,
    ) -> dict:
        # Step 1: Find the target connection
        conn = None
        if data.connection_id is not None:
            if data.connection_id <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid connection ID.",
                )
            conn = db.query(ConnectionRequest).filter(ConnectionRequest.id == data.connection_id).first()
            if not conn:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Connection request with ID {data.connection_id} not found.",
                )
        elif data.partner_id is not None:
            if data.partner_id <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid partner ID.",
                )
            if data.partner_id == creator.id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="You cannot schedule a learning session with yourself.",
                )
            conn = (
                db.query(ConnectionRequest)
                .filter(
                    or_(
                        and_(ConnectionRequest.sender_id == creator.id, ConnectionRequest.receiver_id == data.partner_id),
                        and_(ConnectionRequest.sender_id == data.partner_id, ConnectionRequest.receiver_id == creator.id),
                    )
                )
                .order_by(ConnectionRequest.created_at.desc())
                .first()
            )
            if not conn:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="No connection exists between you and the specified user.",
                )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either connection_id or partner_id must be provided.",
            )

        # Step 2: Validate participant authorization
        if creator.id not in (conn.sender_id, conn.receiver_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to create a session for this connection.",
            )

        # Step 3: Validate that connection is accepted
        if conn.status != ConnectionStatus.ACCEPTED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Cannot schedule learning session. Connection status is '{conn.status}'. "
                    "Only users with an accepted connection can schedule learning sessions."
                ),
            )

        # Step 4: Validate both users are active and not blocked
        partner_id = conn.receiver_id if conn.sender_id == creator.id else conn.sender_id
        partner = db.query(User).filter(User.id == partner_id).first()
        if not partner or not partner.is_active or getattr(partner, "is_blocked", False) or getattr(partner, "role", None) == "blocked":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot schedule learning session: Partner account is inactive or blocked.",
            )

        # Step 5: Check if there's already an active/pending session with the exact same title & time
        room_name = cls.generate_unique_room_name(db)

        session = LearningSession(
            connection_id=conn.id,
            created_by=creator.id,
            title=data.title.strip(),
            skill_name=data.skill_name.strip(),
            description=data.description.strip() if data.description else None,
            scheduled_at=data.scheduled_at,
            room_name=room_name,
            status=LearningSessionStatus.PENDING.value,
        )
        db.add(session)
        db.commit()
        db.refresh(session)

        return cls.format_session_response(db, session, creator.id)

    @classmethod
    def get_my_learning_sessions(
        cls,
        db: Session,
        user_id: int,
        status_filter: Optional[str] = None,
        session_type: Optional[str] = None,
    ) -> list[dict]:
        query = (
            db.query(LearningSession)
            .join(ConnectionRequest, LearningSession.connection_id == ConnectionRequest.id)
            .filter(
                or_(
                    ConnectionRequest.sender_id == user_id,
                    ConnectionRequest.receiver_id == user_id,
                )
            )
        )

        if status_filter:
            cleaned_status = status_filter.lower().strip()
            if cleaned_status in LearningSessionStatus.values():
                query = query.filter(LearningSession.status == cleaned_status)

        if session_type:
            stype = session_type.lower().strip()
            if stype == "incoming":
                query = query.filter(
                    LearningSession.created_by != user_id,
                    LearningSession.status == LearningSessionStatus.PENDING.value,
                )
            elif stype in ("outgoing", "sent"):
                query = query.filter(
                    LearningSession.created_by == user_id,
                    LearningSession.status == LearningSessionStatus.PENDING.value,
                )
            elif stype == "upcoming":
                query = query.filter(
                    LearningSession.status.in_([
                        LearningSessionStatus.ACCEPTED.value,
                        LearningSessionStatus.SCHEDULED.value,
                        LearningSessionStatus.LIVE.value,
                    ])
                )
            elif stype == "history":
                query = query.filter(
                    LearningSession.status.in_([
                        LearningSessionStatus.COMPLETED.value,
                        LearningSessionStatus.REJECTED.value,
                        LearningSessionStatus.CANCELLED.value,
                    ])
                )

        sessions = query.order_by(
            LearningSession.scheduled_at.asc().nulls_last(),
            LearningSession.created_at.desc(),
        ).all()

        return [cls.format_session_response(db, s, user_id) for s in sessions]

    @classmethod
    def get_learning_session_by_id(
        cls,
        db: Session,
        session_id: int,
        current_user_id: int,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        if not session.is_participant(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to view this learning session.",
            )

        return cls.format_session_response(db, session, current_user_id)

    @classmethod
    def accept_learning_session(
        cls,
        db: Session,
        session_id: int,
        current_user_id: int,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        if not session.is_participant(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this learning session.",
            )

        # Only the recipient (not creator) can accept
        if current_user_id == session.created_by:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot accept a session request that you created.",
            )

        if session.status != LearningSessionStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot accept session with status '{session.status}'. Only pending sessions can be accepted.",
            )

        new_status = (
            LearningSessionStatus.SCHEDULED.value
            if session.scheduled_at
            else LearningSessionStatus.ACCEPTED.value
        )
        session.status = new_status
        db.commit()
        db.refresh(session)

        return cls.format_session_response(db, session, current_user_id)

    @classmethod
    def reject_learning_session(
        cls,
        db: Session,
        session_id: int,
        current_user_id: int,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        if not session.is_participant(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this learning session.",
            )

        if current_user_id == session.created_by:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot reject a session request that you created. Cancel it instead.",
            )

        if session.status != LearningSessionStatus.PENDING.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot reject session with status '{session.status}'. Only pending sessions can be rejected.",
            )

        session.status = LearningSessionStatus.REJECTED.value
        db.commit()
        db.refresh(session)

        return cls.format_session_response(db, session, current_user_id)

    @classmethod
    def cancel_learning_session(
        cls,
        db: Session,
        session_id: int,
        current_user_id: int,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        if not session.is_participant(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to modify this learning session.",
            )

        if session.status in (
            LearningSessionStatus.COMPLETED.value,
            LearningSessionStatus.CANCELLED.value,
            LearningSessionStatus.REJECTED.value,
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot cancel session with status '{session.status}'.",
            )

        session.status = LearningSessionStatus.CANCELLED.value
        db.commit()
        db.refresh(session)

        return cls.format_session_response(db, session, current_user_id)

    @classmethod
    def complete_learning_session(
        cls,
        db: Session,
        session_id: int,
        current_user_id: int,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        if not session.is_participant(current_user_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to complete this learning session.",
            )

        if session.status in (
            LearningSessionStatus.COMPLETED.value,
            LearningSessionStatus.CANCELLED.value,
            LearningSessionStatus.REJECTED.value,
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot complete session with status '{session.status}'.",
            )

        session.status = LearningSessionStatus.COMPLETED.value
        db.commit()
        db.refresh(session)

        return cls.format_session_response(db, session, current_user_id)

    @classmethod
    def authorize_and_join_session(
        cls,
        db: Session,
        session_id: int,
        current_user: User,
    ) -> dict:
        if session_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid session ID.",
            )

        session = db.query(LearningSession).filter(LearningSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Learning session not found.",
            )

        # Security Rule: Only intended participants can join
        if not session.is_participant(current_user.id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to join this learning session.",
            )

        # Security Rule: Only accepted, scheduled, or live sessions can be joined
        if not session.can_join:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Cannot join session with status '{session.status}'. "
                    "Only accepted or scheduled learning sessions can be joined."
                ),
            )

        # If currently accepted or scheduled, transition to 'live'
        if session.status in (
            LearningSessionStatus.ACCEPTED.value,
            LearningSessionStatus.SCHEDULED.value,
        ):
            session.status = LearningSessionStatus.LIVE.value
            db.commit()
            db.refresh(session)

        domain = settings.JITSI_DOMAIN
        meeting_url = f"https://{domain}/{session.room_name}"

        partner_id = session.get_partner_id(current_user.id)
        partner = db.query(User).filter(User.id == partner_id).first() if partner_id else None

        avatar_url = current_user.profile.profile_photo_url if current_user.profile else None

        return {
            "session_id": session.id,
            "room_name": session.room_name,
            "domain": domain,
            "meeting_url": meeting_url,
            "title": session.title,
            "skill_name": session.skill_name,
            "status": session.status,
            "user_info": {
                "displayName": current_user.name,
                "email": current_user.email,
                "avatarUrl": avatar_url,
            },
            "partner_info": cls._get_participant_info(partner),
        }
