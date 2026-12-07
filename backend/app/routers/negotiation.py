from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, NegotiationOffer, Notification, Property, User
from app.schemas import OfferCounter, OfferCreate, OfferDecision
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/offers", tags=["AI Negotiation"])


def _serialize_offer(o: NegotiationOffer, db: Session) -> dict:
    prop = db.query(Property).filter(Property.id == o.property_id).first()
    seeker = db.query(User).filter(User.id == o.seeker_id).first()
    owner = db.query(User).filter(User.id == o.owner_id).first()
    return {
        "id": o.id,
        "property_id": o.property_id,
        "property_title": prop.title if prop else "Property",
        "property_locality": f"{prop.locality}, {prop.city}" if prop else "",
        "listing_type": prop.listing_type if prop else "rent",
        "price_period": prop.price_period if prop else "month",
        "seeker_id": o.seeker_id,
        "seeker_name": seeker.full_name if seeker else "Seeker",
        "owner_id": o.owner_id,
        "owner_name": owner.full_name if owner else "Owner",
        "asking_price": o.asking_price,
        "offered_price": o.offered_price,
        "counter_price": o.counter_price,
        "currency": o.currency,
        "currency_symbol": "₹" if o.currency == "INR" else "د.إ",
        "status": o.status,
        "last_action_by": o.last_action_by,
        "ai_summary": o.ai_summary,
        "history": o.history or [],
        "expires_at": o.expires_at.isoformat() if o.expires_at else None,
        "created_at": o.created_at.isoformat() if o.created_at else None,
        "updated_at": o.updated_at.isoformat() if o.updated_at else None,
    }


@router.get("")
def list_offers(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(NegotiationOffer)
    if user.role != "admin":
        q = q.filter((NegotiationOffer.seeker_id == user.id) | (NegotiationOffer.owner_id == user.id))
    offers = q.order_by(NegotiationOffer.updated_at.desc()).all()
    return {"items": [_serialize_offer(o, db) for o in offers]}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_offer(payload: OfferCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == payload.property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    if prop.owner_id == user.id:
        raise HTTPException(status_code=400, detail="Owners cannot make offers on their own listings")

    sym = "₹" if prop.country == "IN" else "د.إ"
    now = datetime.now(timezone.utc)
    offer = NegotiationOffer(
        property_id=prop.id,
        seeker_id=user.id,
        owner_id=prop.owner_id,
        asking_price=prop.price,
        offered_price=payload.offered_price,
        currency=prop.currency,
        status="pending_owner",
        last_action_by="seeker",
        ai_summary=f"Interested party offered {sym}{payload.offered_price:,.0f} against asking price {sym}{prop.price:,.0f}.",
        history=[
            {
                "actor": "seeker",
                "action": "initial_offer",
                "amount": payload.offered_price,
                "note": payload.note,
                "timestamp": now.isoformat(),
            }
        ],
        expires_at=now + timedelta(days=3),
    )
    db.add(offer)
    db.add(
        Notification(
            user_id=prop.owner_id,
            category="negotiation",
            title=f"Offer Received: {sym}{payload.offered_price:,.0f}",
            body=f"An interested seeker offered {sym}{payload.offered_price:,.0f} against your asking price of {sym}{prop.price:,.0f} for {prop.title}.",
            link_url="/negotiations",
        )
    )
    db.add(AuditLog(actor_id=user.id, action="offer.create", entity_type="negotiation_offer", entity_id=offer.id))
    db.commit()
    db.refresh(offer)
    return _serialize_offer(offer, db)


@router.post("/{offer_id}/counter")
def counter_offer(offer_id: str, payload: OfferCounter, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    offer = db.query(NegotiationOffer).filter(NegotiationOffer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    if user.id not in (offer.owner_id, offer.seeker_id):
        raise HTTPException(status_code=403, detail="Unauthorized")
    if offer.status in ("accepted", "rejected", "expired"):
        raise HTTPException(status_code=400, detail=f"Cannot counter an offer in '{offer.status}' status")

    actor = "owner" if user.id == offer.owner_id else "seeker"
    sym = "₹" if offer.currency == "INR" else "د.إ"
    history = list(offer.history or [])
    history.append(
        {
            "actor": actor,
            "action": "counter_offer",
            "amount": payload.counter_price,
            "note": payload.note,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    offer.counter_price = payload.counter_price
    offer.status = "countered"
    offer.last_action_by = actor
    offer.history = history
    offer.ai_summary = f"{actor.title()} proposed a counteroffer of {sym}{payload.counter_price:,.0f}."
    offer.expires_at = datetime.now(timezone.utc) + timedelta(days=3)

    notify_id = offer.seeker_id if actor == "owner" else offer.owner_id
    db.add(
        Notification(
            user_id=notify_id,
            category="negotiation",
            title=f"Counteroffer: {sym}{payload.counter_price:,.0f}",
            body=f"{actor.title()} countered at {sym}{payload.counter_price:,.0f}. {payload.note}",
            link_url="/negotiations",
        )
    )
    db.commit()
    db.refresh(offer)
    return _serialize_offer(offer, db)


@router.post("/{offer_id}/accept")
def accept_offer(offer_id: str, payload: OfferDecision, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    offer = db.query(NegotiationOffer).filter(NegotiationOffer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    if user.id not in (offer.owner_id, offer.seeker_id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    actor = "owner" if user.id == offer.owner_id else "seeker"
    agreed_amount = offer.counter_price if offer.counter_price is not None else offer.offered_price
    sym = "₹" if offer.currency == "INR" else "د.إ"

    history = list(offer.history or [])
    history.append(
        {
            "actor": actor,
            "action": "accepted",
            "amount": agreed_amount,
            "note": payload.note or "Accepted with explicit human authorization. Non-binding until formal lease/sale execution.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    offer.status = "accepted"
    offer.last_action_by = actor
    offer.history = history
    offer.ai_summary = f"Both parties aligned at {sym}{agreed_amount:,.0f}. Proceed to visit/documentation and platform service fee."

    notify_id = offer.seeker_id if actor == "owner" else offer.owner_id
    db.add(
        Notification(
            user_id=notify_id,
            category="negotiation",
            title=f"Offer Accepted at {sym}{agreed_amount:,.0f}",
            body="Your negotiated price was accepted. Proceed to visit or complete service fee checkout.",
            link_url="/negotiations",
        )
    )
    db.commit()
    db.refresh(offer)
    return _serialize_offer(offer, db)


@router.post("/{offer_id}/reject")
def reject_offer(offer_id: str, payload: OfferDecision, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    offer = db.query(NegotiationOffer).filter(NegotiationOffer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    if user.id not in (offer.owner_id, offer.seeker_id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    actor = "owner" if user.id == offer.owner_id else "seeker"
    history = list(offer.history or [])
    history.append(
        {
            "actor": actor,
            "action": "rejected",
            "amount": offer.counter_price or offer.offered_price,
            "note": payload.note,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    offer.status = "rejected"
    offer.last_action_by = actor
    offer.history = history

    notify_id = offer.seeker_id if actor == "owner" else offer.owner_id
    db.add(
        Notification(
            user_id=notify_id,
            category="negotiation",
            title="Offer Declined",
            body=f"The {actor} declined the offer. {payload.note}",
            link_url="/negotiations",
        )
    )
    db.commit()
    db.refresh(offer)
    return _serialize_offer(offer, db)


@router.post("/{offer_id}/escalate")
def escalate_offer(offer_id: str, payload: OfferDecision, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    offer = db.query(NegotiationOffer).filter(NegotiationOffer.id == offer_id).first()
    if not offer:
        raise HTTPException(status_code=404, detail="Offer not found")
    if user.id not in (offer.owner_id, offer.seeker_id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    offer.status = "escalated_human"
    history = list(offer.history or [])
    history.append(
        {
            "actor": "user",
            "action": "escalated_to_human",
            "amount": offer.counter_price or offer.offered_price,
            "note": payload.note or "Requested human specialist review.",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    offer.history = history
    db.commit()
    db.refresh(offer)
    return _serialize_offer(offer, db)
