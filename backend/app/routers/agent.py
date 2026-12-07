from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import AgentSession, Property, SavedProperty, SearchPreference, User
from app.schemas import (
    AgentChatRequest,
    AgentCompareRequest,
    AgentContactOwnerRequest,
    AgentNegotiateRequest,
    AgentSearchRequest,
)
from app.services.ai_agent_service import (
    build_comparison_analysis,
    get_ai_engine_status,
    handle_agent_chat,
    parse_natural_query,
    search_properties_from_db,
)
from app.services.auth_service import get_current_user, get_current_user_optional
from app.services.property_serializer import serialize_property

router = APIRouter(prefix="/api/agent", tags=["AI Property Assistant"])


@router.get("/status")
def agent_status():
    return get_ai_engine_status()


@router.post("/chat")
def agent_chat(
    payload: AgentChatRequest,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    return handle_agent_chat(
        db=db,
        message=payload.message,
        user=user,
        session_id=payload.session_id,
        guest_token=payload.guest_token,
        country_context=payload.country_context,
        action_context=payload.action_context,
    )


@router.get("/sessions/{session_id}")
def get_session_history(
    session_id: str,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    session = db.query(AgentSession).filter(AgentSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Agent session not found")
    if session.user_id and (not user or (session.user_id != user.id and user.role != "admin")):
        raise HTTPException(status_code=403, detail="Unauthorized to access this agent session")
    return {
        "session_id": session.id,
        "country_context": session.country_context,
        "memory_summary": session.memory_summary,
        "turns": [
            {
                "id": t.id,
                "role": t.role,
                "content": t.content,
                "payload": t.structured_payload,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in session.turns
        ],
    }


@router.post("/search")
def agent_search(
    payload: AgentSearchRequest,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    parsed = parse_natural_query(payload.query, db, default_country=payload.country or "IN")
    if payload.country:
        parsed["country"] = payload.country
    matches = search_properties_from_db(db, parsed, viewer=user, limit=payload.limit)
    saved_ids = {sp.property_id for sp in db.query(SavedProperty).filter(SavedProperty.user_id == user.id).all()} if user else set()
    cards = []
    for prop, score, reasons in matches:
        item = serialize_property(prop, viewer=user, saved_ids=saved_ids)
        item["ai_match_score"] = round(min(99, max(45, score)))
        item["ai_match_reasons"] = reasons
        cards.append(item)
    return {"extracted_filters": parsed, "items": cards, "total": len(cards)}


@router.post("/compare")
def agent_compare(
    payload: AgentCompareRequest,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification), joinedload(Property.owner))
        .filter(Property.id.in_(payload.property_ids), Property.deleted_at.is_(None))
        .all()
    )
    if len(props) < 2:
        raise HTTPException(status_code=400, detail="At least 2 valid properties are required for comparison")
    analysis = build_comparison_analysis(props, preferences=payload.preferences or "")
    return {
        "analysis": analysis,
        "properties": [serialize_property(p, viewer=user) for p in props],
    }


@router.post("/negotiate")
def agent_negotiate(
    payload: AgentNegotiateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == payload.property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    return handle_agent_chat(
        db=db,
        message=f"Negotiate this property to {prop.currency} {payload.offered_price:,.0f}. {payload.note}",
        user=user,
        country_context=prop.country,
        action_context={
            "intent": "negotiate",
            "property_id": prop.id,
            "consent_confirmed": payload.consent_confirmed,
            "note": payload.note,
        },
    )


@router.post("/contact-owner")
def agent_contact_owner(
    payload: AgentContactOwnerRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == payload.property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    return handle_agent_chat(
        db=db,
        message="Contact the owner of this property",
        user=user,
        country_context=prop.country,
        action_context={
            "intent": "contact_owner",
            "property_id": prop.id,
            "consent_confirmed": payload.consent_confirmed,
            "custom_message": payload.custom_message,
        },
    )


@router.post("/recommendations")
def agent_recommendations(
    country: Optional[str] = None,
    user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    filters = {"country": country or (user.country_code if user else "IN")}
    if user:
        saved = (
            db.query(Property)
            .join(SavedProperty, SavedProperty.property_id == Property.id)
            .filter(SavedProperty.user_id == user.id)
            .all()
        )
        prefs = db.query(SearchPreference).filter(SearchPreference.user_id == user.id).all()
        if saved:
            filters["city"] = saved[0].city
            filters["listing_type"] = saved[0].listing_type
            filters["max_budget"] = saved[0].price * 1.2
            filters["bedrooms"] = saved[0].bedrooms
        elif prefs:
            filters["city"] = prefs[0].city
            filters["listing_type"] = prefs[0].listing_type
            filters["max_budget"] = prefs[0].max_budget

    matches = search_properties_from_db(db, filters, viewer=user, limit=6)
    return {
        "basis": "Learned from your saved properties, alerts, and budget preferences (never shared with owners)." if user else "Curated verified highlights.",
        "items": [
            {**serialize_property(p, viewer=user), "ai_match_score": round(min(99, max(50, s))), "ai_match_reasons": r}
            for p, s, r in matches
        ],
    }
