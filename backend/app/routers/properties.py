from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import (
    AuditLog,
    City,
    CountryConfig,
    NegotiationOffer,
    Notification,
    Organization,
    Property,
    PropertyAmenity,
    PropertyImage,
    PropertyVerification,
    PropertyVisit,
    SavedProperty,
    SearchPreference,
    User,
)
from app.schemas import PropertyCreate, PropertyUpdate
from app.services.ai_agent_service import haversine_km
from app.services.auth_service import get_current_user, get_current_user_optional, require_roles
from app.services.property_serializer import (
    compute_duplicate_signature,
    compute_image_hash,
    detect_suspicious_price,
    serialize_property,
)

router = APIRouter(tags=["Properties & Locations"])


@router.get("/api/config/locations")
def get_location_configs(db: Session = Depends(get_db)):
    countries = db.query(CountryConfig).all()
    cities = db.query(City).filter(City.is_active.is_(True)).order_by(City.name).all()
    return {
        "countries": [
            {
                "code": c.code,
                "name": c.name,
                "currency_code": c.currency_code,
                "currency_symbol": c.currency_symbol,
                "phone_prefix": c.phone_prefix,
                "area_unit": c.area_unit,
                "listing_fields_schema": c.listing_fields_schema,
                "verification_workflow": c.verification_workflow,
            }
            for c in countries
        ],
        "cities": [
            {
                "id": ct.id,
                "country_code": ct.country_code,
                "name": ct.name,
                "slug": ct.slug,
                "latitude": ct.latitude,
                "longitude": ct.longitude,
                "popular_localities": ct.popular_localities or [],
            }
            for ct in cities
        ],
    }


@router.get("/api/properties")
def list_properties(
    country: Optional[str] = None,
    city: Optional[str] = None,
    locality: Optional[str] = None,
    q: Optional[str] = None,
    listing_type: Optional[str] = None,
    category: Optional[str] = None,
    property_group: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    bedrooms: Optional[int] = None,
    furnishing_status: Optional[str] = None,
    amenity: Optional[str] = None,
    verified_only: bool = False,
    featured_only: bool = False,
    owner_only: bool = False,
    sort_by: str = "newest",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    viewer: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    query = db.query(Property).options(
        joinedload(Property.images),
        joinedload(Property.amenities),
        joinedload(Property.verification),
        joinedload(Property.owner),
        joinedload(Property.organization),
    ).filter(Property.deleted_at.is_(None))

    if owner_only:
        if not viewer:
            raise HTTPException(status_code=401, detail="Authentication required for owner listings")
        query = query.filter(Property.owner_id == viewer.id)
    else:
        query = query.filter(
            Property.availability_status.in_(["available", "under_negotiation"]),
            Property.verification_status.notin_(["rejected", "suspended"]),
        )

    if country:
        query = query.filter(Property.country == country.upper())
    if city:
        query = query.filter(Property.city.ilike(f"%{city}%"))
    if locality:
        query = query.filter(Property.locality.ilike(f"%{locality}%"))
    if q:
        like = f"%{q}%"
        query = query.filter(
            (Property.title.ilike(like))
            | (Property.locality.ilike(like))
            | (Property.city.ilike(like))
            | (Property.description.ilike(like))
        )
    if listing_type:
        query = query.filter(Property.listing_type == listing_type)
    if category:
        query = query.filter(Property.category == category)
    if property_group:
        query = query.filter(Property.property_group == property_group)
    if min_price is not None:
        query = query.filter(Property.price >= min_price)
    if max_price is not None:
        query = query.filter(Property.price <= max_price)
    if bedrooms is not None:
        query = query.filter(Property.bedrooms == bedrooms)
    if furnishing_status:
        query = query.filter(Property.furnishing_status == furnishing_status)
    if verified_only:
        query = query.filter(Property.verification_status == "verified_under_defined_checks")
    if featured_only:
        query = query.filter(Property.is_featured.is_(True))

    props = query.all()

    if amenity:
        am_lower = amenity.lower()
        props = [p for p in props if any(am_lower in a.name.lower() for a in (p.amenities or []))]

    if sort_by == "price_asc":
        props.sort(key=lambda x: x.price)
    elif sort_by == "price_desc":
        props.sort(key=lambda x: x.price, reverse=True)
    elif sort_by == "area_desc":
        props.sort(key=lambda x: x.built_up_area_sqft, reverse=True)
    else:
        props.sort(key=lambda x: (x.is_featured, x.created_at or datetime.min.replace(tzinfo=timezone.utc)), reverse=True)

    total = len(props)
    start = (page - 1) * limit
    sliced = props[start : start + limit]

    saved_ids = set()
    if viewer:
        saved_ids = {sp.property_id for sp in db.query(SavedProperty).filter(SavedProperty.user_id == viewer.id).all()}

    return {
        "items": [serialize_property(p, viewer=viewer, saved_ids=saved_ids) for p in sliced],
        "total": total,
        "page": page,
        "limit": limit,
    }


@router.get("/api/properties/nearby")
def nearby_properties(
    lat: float,
    lng: float,
    radius_km: float = Query(15.0, ge=0.5, le=100.0),
    viewer: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification), joinedload(Property.owner))
        .filter(Property.deleted_at.is_(None), Property.availability_status == "available")
        .all()
    )
    results = []
    for p in props:
        dist = haversine_km(lat, lng, p.latitude, p.longitude)
        if dist <= radius_km:
            item = serialize_property(p, viewer=viewer)
            item["distance_km"] = round(dist, 2)
            results.append(item)
    results.sort(key=lambda x: x["distance_km"])
    return {"items": results, "total": len(results)}


@router.get("/api/properties/saved")
def list_saved_properties(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    saved = db.query(SavedProperty).filter(SavedProperty.user_id == user.id).all()
    ids = [s.property_id for s in saved]
    if not ids:
        return {"items": []}
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification), joinedload(Property.owner))
        .filter(Property.id.in_(ids), Property.deleted_at.is_(None))
        .all()
    )
    saved_set = set(ids)
    return {"items": [serialize_property(p, viewer=user, saved_ids=saved_set) for p in props]}


@router.post("/api/properties/{property_id}/save")
def toggle_save_property(property_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    existing = db.query(SavedProperty).filter(SavedProperty.user_id == user.id, SavedProperty.property_id == property_id).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"saved": False, "property_id": property_id}
    db.add(SavedProperty(user_id=user.id, property_id=property_id))
    db.commit()
    return {"saved": True, "property_id": property_id}


@router.get("/api/properties/{property_id}")
def get_property(
    property_id: str,
    viewer: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    prop = (
        db.query(Property)
        .options(
            joinedload(Property.images),
            joinedload(Property.amenities),
            joinedload(Property.verification),
            joinedload(Property.owner),
            joinedload(Property.organization),
        )
        .filter(Property.id == property_id, Property.deleted_at.is_(None))
        .first()
    )
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")

    prop.views_count = (prop.views_count or 0) + 1
    db.commit()

    saved_ids = set()
    if viewer:
        saved_ids = {sp.property_id for sp in db.query(SavedProperty).filter(SavedProperty.user_id == viewer.id).all()}

    return serialize_property(prop, viewer=viewer, saved_ids=saved_ids)


@router.post("/api/properties", status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    user: User = Depends(require_roles("owner", "builder", "admin")),
    db: Session = Depends(get_db),
):
    currency = "INR" if payload.country == "IN" else "AED"
    dup_sig = compute_duplicate_signature(
        payload.country,
        payload.city,
        payload.locality,
        payload.category,
        payload.listing_type,
        payload.bedrooms,
        payload.built_up_area_sqft,
    )
    existing_dup = db.query(Property).filter(Property.duplicate_signature == dup_sig, Property.owner_id == user.id, Property.deleted_at.is_(None)).first()
    suspicious = detect_suspicious_price(payload.country, payload.listing_type, payload.category, payload.price, payload.built_up_area_sqft)

    # Check duplicate image hashes
    dup_img_flag = False
    for img in payload.images:
        ih = compute_image_hash(img.url)
        if db.query(PropertyImage).filter(PropertyImage.image_hash == ih).first():
            dup_img_flag = True

    org = db.query(Organization).filter(Organization.owner_user_id == user.id).first()

    # Never mark verified merely because docs were uploaded! Start at verification_pending
    ver_status = "verification_pending"

    prop = Property(
        owner_id=user.id,
        organization_id=org.id if org else None,
        country=payload.country,
        city=payload.city,
        locality=payload.locality,
        address_masked=payload.address_masked,
        address_full=payload.address_full,
        latitude=payload.latitude,
        longitude=payload.longitude,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        property_group=payload.property_group,
        listing_type=payload.listing_type,
        price=payload.price,
        price_period=payload.price_period,
        currency=currency,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        built_up_area_sqft=payload.built_up_area_sqft,
        carpet_area_sqft=payload.carpet_area_sqft,
        furnishing_status=payload.furnishing_status,
        parking_spaces=payload.parking_spaces,
        availability_status=payload.availability_status,
        available_from=payload.available_from,
        maintenance_charges=payload.maintenance_charges,
        security_deposit=payload.security_deposit,
        nearby_transit=payload.nearby_transit,
        transit_distance_m=payload.transit_distance_m,
        country_specific_data=payload.country_specific_data,
        project_name=payload.project_name,
        total_units=payload.total_units,
        available_units=payload.available_units,
        verification_status=ver_status,
        duplicate_signature=dup_sig,
        suspicious_price_flag=suspicious or bool(existing_dup) or dup_img_flag,
        moderation_notes="Flagged for duplicate/price review" if (suspicious or existing_dup or dup_img_flag) else "",
        expires_at=datetime.now(timezone.utc) + timedelta(days=90),
    )
    db.add(prop)
    db.flush()

    default_img = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
    imgs = payload.images or [{"url": default_img, "media_type": "image", "caption": payload.title, "sort_order": 0}]
    for i, img in enumerate(imgs):
        url = img.url if hasattr(img, "url") else img["url"]
        mtype = img.media_type if hasattr(img, "media_type") else img["media_type"]
        cap = img.caption if hasattr(img, "caption") else img["caption"]
        db.add(PropertyImage(property_id=prop.id, url=url, media_type=mtype, caption=cap, image_hash=compute_image_hash(url), sort_order=i))

    for am in payload.amenities:
        db.add(PropertyAmenity(property_id=prop.id, name=am))

    db.add(
        PropertyVerification(
            property_id=prop.id,
            email_verified=user.email_verified,
            phone_verified=user.phone_verified,
            identity_verified=user.identity_verified,
            ownership_docs_submitted=payload.ownership_doc_submitted,
            ownership_auth_reviewed=False,
            builder_credentials_reviewed=False,
            moderation_reviewed=False,
            visit_confirmed=False,
        )
    )

    # Trigger matching SearchPreference alerts
    alerts = db.query(SearchPreference).filter(SearchPreference.is_active.is_(True), SearchPreference.country == prop.country).all()
    for al in alerts:
        city_ok = not al.city or al.city.lower() in prop.city.lower()
        budget_ok = not al.max_budget or prop.price <= al.max_budget
        type_ok = not al.listing_type or al.listing_type == prop.listing_type
        if city_ok and budget_ok and type_ok:
            db.add(
                Notification(
                    user_id=al.user_id,
                    category="alert_match",
                    title=f"New Alert Match: {prop.title}",
                    body=f"Listed in {prop.locality}, {prop.city} for {prop.currency} {prop.price:,.0f}.",
                    link_url=f"/properties/{prop.id}",
                )
            )

    db.add(AuditLog(actor_id=user.id, action="property.create", entity_type="property", entity_id=prop.id))
    db.commit()
    db.refresh(prop)
    return serialize_property(prop, viewer=user)


@router.patch("/api/properties/{property_id}")
def update_property(
    property_id: str,
    payload: PropertyUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    if prop.owner_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Only the property owner or admin can edit this listing")

    data = payload.model_dump(exclude_unset=True)
    amenities = data.pop("amenities", None)
    images = data.pop("images", None)
    for k, v in data.items():
        setattr(prop, k, v)

    if amenities is not None:
        db.query(PropertyAmenity).filter(PropertyAmenity.property_id == prop.id).delete()
        for am in amenities:
            db.add(PropertyAmenity(property_id=prop.id, name=am))

    if images is not None:
        db.query(PropertyImage).filter(PropertyImage.property_id == prop.id).delete()
        for i, img in enumerate(images):
            db.add(
                PropertyImage(
                    property_id=prop.id,
                    url=img["url"],
                    media_type=img.get("media_type", "image"),
                    caption=img.get("caption", ""),
                    image_hash=compute_image_hash(img["url"]),
                    sort_order=i,
                )
            )

    db.add(AuditLog(actor_id=user.id, action="property.update", entity_type="property", entity_id=prop.id))
    db.commit()
    db.refresh(prop)
    return serialize_property(prop, viewer=user)


@router.delete("/api/properties/{property_id}")
def delete_property(property_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    prop = db.query(Property).filter(Property.id == property_id, Property.deleted_at.is_(None)).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Property not found")
    if prop.owner_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized to delete this listing")
    prop.deleted_at = datetime.now(timezone.utc)
    prop.availability_status = "paused"
    db.add(AuditLog(actor_id=user.id, action="property.delete", entity_type="property", entity_id=prop.id))
    db.commit()
    return {"deleted": True, "id": property_id}


@router.get("/api/owner/dashboard")
def owner_dashboard(user: User = Depends(require_roles("owner", "builder", "admin")), db: Session = Depends(get_db)):
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification))
        .filter(Property.owner_id == user.id, Property.deleted_at.is_(None))
        .all()
    )
    offers = db.query(NegotiationOffer).filter(NegotiationOffer.owner_id == user.id).all()
    visits = db.query(PropertyVisit).filter(PropertyVisit.owner_id == user.id).all()
    return {
        "metrics": {
            "total_listings": len(props),
            "active_listings": sum(1 for p in props if p.availability_status == "available"),
            "total_views": sum(p.views_count or 0 for p in props),
            "pending_offers": sum(1 for o in offers if o.status in ("pending_owner", "countered")),
            "scheduled_visits": sum(1 for v in visits if v.status in ("requested", "confirmed")),
        },
        "listings": [serialize_property(p, viewer=user) for p in props],
    }


@router.get("/api/builder/dashboard")
def builder_dashboard(user: User = Depends(require_roles("builder", "admin")), db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.owner_user_id == user.id).first()
    props = (
        db.query(Property)
        .options(joinedload(Property.images), joinedload(Property.amenities), joinedload(Property.verification))
        .filter(Property.owner_id == user.id, Property.deleted_at.is_(None))
        .all()
    )
    total_units = sum(p.total_units or 1 for p in props)
    available_units = sum(p.available_units or 1 for p in props)
    return {
        "organization": {
            "id": org.id,
            "name": org.name,
            "registration_number": org.registration_number,
            "verification_status": org.verification_status,
            "subscription_tier": org.subscription_tier,
        }
        if org
        else None,
        "metrics": {
            "projects_count": len({p.project_name or p.title for p in props}),
            "total_units": total_units,
            "available_units": available_units,
            "qualified_leads": sum(p.views_count or 0 for p in props) // 5,
        },
        "listings": [serialize_property(p, viewer=user) for p in props],
    }
