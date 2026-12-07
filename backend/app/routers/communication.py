from datetime import datetime, timezone
from typing import Dict, List
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Conversation, Message, Notification, Property, PropertyVisit, User
from app.schemas import ConversationCreate, MessageCreate, VisitCreate, VisitStatusUpdate
from app.services.auth_service import get_current_user

router = APIRouter(tags=["Communication & Visits"])


class ConnectionManager:
    def __init__(self):
        self.active: Dict[str, List[WebSocket]] = {}

    async def connect(self, conversation_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active.setdefault(conversation_id, []).append(websocket)

    def disconnect(self, conversation_id: str, websocket: WebSocket):
        if conversation_id in self.active and websocket in self.active[conversation_id]:
            self.active[conversation_id].remove(websocket)

    async def broadcast(self, conversation_id: str, payload: dict):
        for ws in list(self.active.get(conversation_id, [])):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(conversation_id, ws)


ws_manager = ConnectionManager()


def _serialize_conversation(c: Conversation, db: Session, viewer: User) -> dict:
    prop = db.query(Property).filter(Property.id == c.property_id).first()
    seeker = db.query(User).filter(User.id == c.seeker_id).first()
    owner = db.query(User).filter(User.id == c.owner_id).first()
    both_authorized = c.seeker_authorized_contact_share and c.owner_authorized_contact_share

    other = owner if viewer.id == c.seeker_id else seeker
    return {
        "id": c.id,
        "property_id": c.property_id,
        "property_title": prop.title if prop else "Property",
        "property_locality": f"{prop.locality}, {prop.city}" if prop else "",
        "seeker_id": c.seeker_id,
        "owner_id": c.owner_id,
        "counterpart_name": other.full_name if other else "User",
        "counterpart_role": other.role if other else "owner",
        "counterpart_contact": {
            "email": other.email if (both_authorized and other) else "Protected until authorized",
            "phone": other.phone if (both_authorized and other) else "Protected until authorized",
        },
        "seeker_authorized_contact_share": c.seeker_authorized_contact_share,
        "owner_authorized_contact_share": c.owner_authorized_contact_share,
        "contact_disclosed": both_authorized,
        "status": c.status,
        "last_message_at": c.last_message_at.isoformat() if c.last_message_at else None,
        "last_message_preview": c.messages[-1].content[:100] if c.messages else "",
    }


@router.get("/api/conversations")
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    convs = (
        db.query(Conversation)
        .options(joinedload(Conversation.messages))
        .filter((Conversation.seeker_id == user.id) | (Conversation.owner_id == user.id))
        .order_by(Conversation.last_message_at.desc())
        .all()
    )
    return {"items": [_serialize_conversation(c, db, user) for c in convs]}


@router.post("/api/conversations", status_code=status.HTTP_201_CREATED)
def create_conversation(payload: ConversationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == payload.property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    if prop.owner_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot start an enquiry conversation with yourself")

    existing = (
        db.query(Conversation)
        .filter(Conversation.property_id == prop.id, Conversation.seeker_id == user.id, Conversation.owner_id == prop.owner_id)
        .first()
    )
    if existing:
        msg = Message(conversation_id=existing.id, sender_id=user.id, sender_type="user", content=payload.initial_message)
        existing.last_message_at = datetime.now(timezone.utc)
        db.add(msg)
        db.commit()
        db.refresh(existing)
        return _serialize_conversation(existing, db, user)

    conv = Conversation(
        property_id=prop.id,
        seeker_id=user.id,
        owner_id=prop.owner_id,
        initiated_by_ai=True,
        seeker_authorized_contact_share=payload.authorize_contact_share,
    )
    db.add(conv)
    db.flush()
    db.add(
        Message(
            conversation_id=conv.id,
            sender_id=None,
            sender_type="ai_agent",
            content="RAJ ASSOCIATES AI Property Assistant opened this direct owner-seeker channel. Contact details remain hidden until authorized.",
        )
    )
    db.add(Message(conversation_id=conv.id, sender_id=user.id, sender_type="user", content=payload.initial_message))
    db.add(
        Notification(
            user_id=prop.owner_id,
            category="message",
            title=f"Direct Enquiry for {prop.title}",
            body=payload.initial_message[:140],
            link_url="/messages",
        )
    )
    db.commit()
    db.refresh(conv)
    return _serialize_conversation(conv, db, user)


@router.get("/api/conversations/{conversation_id}/messages")
def list_messages(conversation_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = (
        db.query(Conversation)
        .options(joinedload(Conversation.messages))
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if user.id not in (conv.seeker_id, conv.owner_id) and user.role != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")

    return {
        "conversation": _serialize_conversation(conv, db, user),
        "messages": [
            {
                "id": m.id,
                "sender_id": m.sender_id,
                "sender_type": m.sender_type,
                "content": m.content,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in conv.messages
        ],
    }


@router.post("/api/conversations/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_message(conversation_id: str, payload: MessageCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if user.id not in (conv.seeker_id, conv.owner_id):
        raise HTTPException(status_code=403, detail="Forbidden")

    msg = Message(conversation_id=conv.id, sender_id=user.id, sender_type="user", content=payload.content)
    conv.last_message_at = datetime.now(timezone.utc)
    db.add(msg)

    recipient_id = conv.owner_id if user.id == conv.seeker_id else conv.seeker_id
    db.add(
        Notification(
            user_id=recipient_id,
            category="message",
            title=f"New message from {user.full_name}",
            body=payload.content[:120],
            link_url="/messages",
        )
    )
    db.commit()
    db.refresh(msg)

    out = {
        "id": msg.id,
        "sender_id": msg.sender_id,
        "sender_type": msg.sender_type,
        "content": msg.content,
        "created_at": msg.created_at.isoformat() if msg.created_at else None,
    }
    await ws_manager.broadcast(conversation_id, out)
    return out


@router.post("/api/conversations/{conversation_id}/authorize-contact")
def authorize_contact_share(conversation_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    if user.id == conv.seeker_id:
        conv.seeker_authorized_contact_share = True
    elif user.id == conv.owner_id:
        conv.owner_authorized_contact_share = True
    else:
        raise HTTPException(status_code=403, detail="Forbidden")

    db.add(
        Message(
            conversation_id=conv.id,
            sender_id=None,
            sender_type="system",
            content=f"{user.full_name} authorized contact detail sharing.",
        )
    )
    db.commit()
    db.refresh(conv)
    return _serialize_conversation(conv, db, user)


# --- Visits ---
@router.get("/api/visits")
def list_visits(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(PropertyVisit)
    if user.role != "admin":
        q = q.filter((PropertyVisit.seeker_id == user.id) | (PropertyVisit.owner_id == user.id))
    visits = q.order_by(PropertyVisit.created_at.desc()).all()
    items = []
    for v in visits:
        prop = db.query(Property).filter(Property.id == v.property_id).first()
        seeker = db.query(User).filter(User.id == v.seeker_id).first()
        owner = db.query(User).filter(User.id == v.owner_id).first()
        items.append(
            {
                "id": v.id,
                "property_id": v.property_id,
                "property_title": prop.title if prop else "Property",
                "property_locality": f"{prop.locality}, {prop.city}" if prop else "",
                "seeker_id": v.seeker_id,
                "seeker_name": seeker.full_name if seeker else "Seeker",
                "owner_id": v.owner_id,
                "owner_name": owner.full_name if owner else "Owner",
                "preferred_date": v.preferred_date,
                "preferred_time_slot": v.preferred_time_slot,
                "visit_mode": v.visit_mode,
                "status": v.status,
                "notes": v.notes,
                "created_at": v.created_at.isoformat() if v.created_at else None,
            }
        )
    return {"items": items}


@router.post("/api/visits", status_code=status.HTTP_201_CREATED)
def schedule_visit(payload: VisitCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == payload.property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")

    visit = PropertyVisit(
        property_id=prop.id,
        seeker_id=user.id,
        owner_id=prop.owner_id,
        preferred_date=payload.preferred_date,
        preferred_time_slot=payload.preferred_time_slot,
        visit_mode=payload.visit_mode,
        status="requested",
        notes=payload.notes,
    )
    db.add(visit)
    db.add(
        Notification(
            user_id=prop.owner_id,
            category="visit",
            title=f"Visit Requested: {prop.title}",
            body=f"{user.full_name} requested a {payload.visit_mode.replace('_', ' ')} visit on {payload.preferred_date} ({payload.preferred_time_slot}).",
            link_url="/visits",
        )
    )
    db.commit()
    db.refresh(visit)
    return {
        "id": visit.id,
        "property_id": visit.property_id,
        "status": visit.status,
        "preferred_date": visit.preferred_date,
        "preferred_time_slot": visit.preferred_time_slot,
        "visit_mode": visit.visit_mode,
    }


@router.patch("/api/visits/{visit_id}")
def update_visit_status(visit_id: str, payload: VisitStatusUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    visit = db.query(PropertyVisit).filter(PropertyVisit.id == visit_id).first()
    if not visit:
        raise HTTPException(status_code=404, detail="Visit not found")
    if user.id not in (visit.seeker_id, visit.owner_id) and user.role != "admin":
        raise HTTPException(status_code=403, detail="Forbidden")

    visit.status = payload.status
    if payload.preferred_date:
        visit.preferred_date = payload.preferred_date
    if payload.preferred_time_slot:
        visit.preferred_time_slot = payload.preferred_time_slot

    other_id = visit.seeker_id if user.id == visit.owner_id else visit.owner_id
    db.add(
        Notification(
            user_id=other_id,
            category="visit",
            title=f"Visit {payload.status.title()}",
            body=f"Visit scheduled for {visit.preferred_date} ({visit.preferred_time_slot}) is now {payload.status}.",
            link_url="/visits",
        )
    )
    db.commit()
    return {"id": visit.id, "status": visit.status, "preferred_date": visit.preferred_date, "preferred_time_slot": visit.preferred_time_slot}
