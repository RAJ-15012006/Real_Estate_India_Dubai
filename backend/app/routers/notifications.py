from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Notification, SearchPreference, User
from app.schemas import AlertCreate
from app.services.auth_service import get_current_user

router = APIRouter(tags=["Notifications & Alerts"])


@router.get("/api/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    return {
        "unread_count": sum(1 for n in items if not n.is_read),
        "items": [
            {
                "id": n.id,
                "category": n.category,
                "title": n.title,
                "body": n.body,
                "link_url": n.link_url,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ],
    }


@router.patch("/api/notifications/{notification_id}/read")
def mark_notification_read(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == user.id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"id": n.id, "is_read": True}


@router.get("/api/alerts")
def list_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    alerts = (
        db.query(SearchPreference)
        .filter(SearchPreference.user_id == user.id)
        .order_by(SearchPreference.created_at.desc())
        .all()
    )
    return {
        "items": [
            {
                "id": a.id,
                "label": a.label,
                "natural_query": a.natural_query,
                "country": a.country,
                "city": a.city,
                "locality": a.locality,
                "listing_type": a.listing_type,
                "category": a.category,
                "max_budget": a.max_budget,
                "min_bedrooms": a.min_bedrooms,
                "furnishing_status": a.furnishing_status,
                "required_amenities": a.required_amenities or [],
                "alert_channels": a.alert_channels or [],
                "is_active": a.is_active,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in alerts
        ]
    }


@router.post("/api/alerts", status_code=status.HTTP_201_CREATED)
def create_alert(payload: AlertCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    alert = SearchPreference(
        user_id=user.id,
        label=payload.label,
        natural_query=payload.natural_query,
        country=payload.country,
        city=payload.city,
        locality=payload.locality,
        listing_type=payload.listing_type,
        category=payload.category,
        max_budget=payload.max_budget,
        min_bedrooms=payload.min_bedrooms,
        furnishing_status=payload.furnishing_status,
        required_amenities=payload.required_amenities,
        alert_channels=payload.alert_channels,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return {"id": alert.id, "label": alert.label, "is_active": alert.is_active}


@router.delete("/api/alerts/{alert_id}")
def delete_alert(alert_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    alert = db.query(SearchPreference).filter(SearchPreference.id == alert_id, SearchPreference.user_id == user.id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    db.delete(alert)
    db.commit()
    return {"deleted": True, "id": alert_id}
