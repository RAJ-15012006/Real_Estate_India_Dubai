import re
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import (
    AuditLog,
    City,
    CommissionRule,
    Property,
    PropertyVerification,
    Report,
    Transaction,
    User,
)
from app.schemas import CityCreate, CommissionRuleUpdate, ReportCreate, VerificationUpdate
from app.services.auth_service import get_current_user, require_roles
from app.services.property_serializer import serialize_property

router = APIRouter(tags=["Admin, Trust & Safety"])


@router.post("/api/reports", status_code=status.HTTP_201_CREATED)
def submit_report(payload: ReportCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.property_id and not payload.reported_user_id:
        raise HTTPException(status_code=400, detail="Either property_id or reported_user_id is required")
    report = Report(
        reporter_id=user.id,
        property_id=payload.property_id,
        reported_user_id=payload.reported_user_id,
        reason=payload.reason,
        details=payload.details,
        status="open",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return {"id": report.id, "status": report.status}


@router.get("/api/admin/dashboard")
def admin_dashboard(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    users_count = db.query(User).filter(User.deleted_at.is_(None)).count()
    props_count = db.query(Property).filter(Property.deleted_at.is_(None)).count()
    pending_ver = db.query(Property).filter(Property.verification_status.in_(["verification_pending", "partially_verified", "unverified"])).count()
    open_reports = db.query(Report).filter(Report.status.in_(["open", "investigating"])).count()
    flagged_props = db.query(Property).filter(Property.suspicious_price_flag.is_(True)).count()
    txs = db.query(Transaction).all()
    revenue_in = sum(t.service_fee for t in txs if t.country_code == "IN" and t.status == "completed")
    revenue_ae = sum(t.service_fee for t in txs if t.country_code == "AE" and t.status == "completed")
    return {
        "metrics": {
            "total_users": users_count,
            "total_properties": props_count,
            "pending_verifications": pending_ver,
            "open_reports": open_reports,
            "flagged_listings": flagged_props,
            "revenue_in_inr": revenue_in,
            "revenue_ae_aed": revenue_ae,
        }
    }


@router.get("/api/admin/verifications")
def admin_verifications(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification), joinedload(Property.owner))
        .filter(Property.deleted_at.is_(None))
        .order_by(Property.created_at.desc())
        .all()
    )
    return {"items": [serialize_property(p, viewer=admin) for p in props]}


@router.patch("/api/admin/properties/{property_id}/verification")
def update_property_verification(
    property_id: str,
    payload: VerificationUpdate,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    valid_statuses = {
        "unverified",
        "verification_pending",
        "partially_verified",
        "verified_under_defined_checks",
        "rejected",
        "suspended",
    }
    if payload.verification_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {sorted(valid_statuses)}")

    prop = db.query(Property).filter(Property.id == property_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")

    prop.verification_status = payload.verification_status
    if payload.verification_status in ("rejected", "suspended"):
        prop.availability_status = "paused"

    ver = prop.verification
    if not ver:
        ver = PropertyVerification(property_id=prop.id)
        db.add(ver)
    for field in [
        "email_verified",
        "phone_verified",
        "identity_verified",
        "ownership_docs_submitted",
        "ownership_auth_reviewed",
        "builder_credentials_reviewed",
        "moderation_reviewed",
        "visit_confirmed",
    ]:
        val = getattr(payload, field)
        if val is not None:
            setattr(ver, field, val)
    ver.reviewer_id = admin.id
    if payload.review_notes:
        ver.review_notes = payload.review_notes

    db.add(
        AuditLog(
            actor_id=admin.id,
            action="admin.verify_property",
            entity_type="property",
            entity_id=prop.id,
            details={"status": payload.verification_status},
        )
    )
    db.commit()
    return {"property_id": prop.id, "verification_status": prop.verification_status}


@router.get("/api/admin/reports")
def list_reports(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    reports = db.query(Report).order_by(Report.created_at.desc()).all()
    return {
        "items": [
            {
                "id": r.id,
                "reporter_id": r.reporter_id,
                "property_id": r.property_id,
                "reported_user_id": r.reported_user_id,
                "reason": r.reason,
                "details": r.details,
                "status": r.status,
                "resolution_notes": r.resolution_notes,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in reports
        ]
    }


@router.patch("/api/admin/reports/{report_id}")
def resolve_report(
    report_id: str,
    status_val: str,
    resolution_notes: str = "",
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    report.status = status_val
    report.resolution_notes = resolution_notes
    db.commit()
    return {"id": report.id, "status": report.status}


@router.get("/api/admin/users")
def list_users(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    users = db.query(User).filter(User.deleted_at.is_(None)).order_by(User.created_at.desc()).all()
    return {
        "items": [
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "country_code": u.country_code,
                "email_verified": u.email_verified,
                "phone_verified": u.phone_verified,
                "identity_verified": u.identity_verified,
                "is_suspended": u.is_suspended,
            }
            for u in users
        ]
    }


@router.patch("/api/admin/users/{user_id}/suspend")
def toggle_suspend_user(user_id: str, suspend: bool, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_suspended = suspend
    db.add(AuditLog(actor_id=admin.id, action="admin.suspend_user", entity_type="user", entity_id=user.id, details={"suspend": suspend}))
    db.commit()
    return {"id": user.id, "is_suspended": user.is_suspended}


@router.post("/api/admin/cities", status_code=status.HTTP_201_CREATED)
def add_city(payload: CityCreate, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    slug = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")
    city = City(
        country_code=payload.country_code,
        name=payload.name,
        slug=slug,
        latitude=payload.latitude,
        longitude=payload.longitude,
        popular_localities=payload.popular_localities,
    )
    db.add(city)
    db.add(AuditLog(actor_id=admin.id, action="admin.add_city", entity_type="city", details={"name": payload.name, "country": payload.country_code}))
    db.commit()
    db.refresh(city)
    return {"id": city.id, "name": city.name, "country_code": city.country_code, "slug": city.slug}


@router.patch("/api/admin/commission-rules/{rule_id}")
def update_commission_rule(
    rule_id: str,
    payload: CommissionRuleUpdate,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    rule = db.query(CommissionRule).filter(CommissionRule.id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Commission rule not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(rule, k, v)
    db.commit()
    return {"id": rule.id, "amount": rule.amount, "fee_mode": rule.fee_mode, "is_active": rule.is_active}
