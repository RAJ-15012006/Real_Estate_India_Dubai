import hashlib
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from app.models import Property, User


def compute_duplicate_signature(
    country: str, city: str, locality: str, category: str, listing_type: str, bedrooms: int, area_sqft: float
) -> str:
    raw = f"{country.upper()}|{city.strip().lower()}|{locality.strip().lower()}|{category.lower()}|{listing_type.lower()}|{bedrooms}|{round(area_sqft, -1)}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


def compute_image_hash(url: str) -> str:
    return hashlib.sha256(url.strip().encode("utf-8")).hexdigest()[:24]


def detect_suspicious_price(country: str, listing_type: str, category: str, price: float, area_sqft: float) -> bool:
    if area_sqft <= 0 or price <= 0:
        return True
    if country == "IN":
        if listing_type == "rent" and price < 2500:
            return True
        if listing_type == "sale" and (price / area_sqft) < 1200:
            return True
    elif country == "AE":
        if listing_type == "rent" and price < 12000:
            return True
        if listing_type == "sale" and (price / area_sqft) < 350:
            return True
    return False


def serialize_property(
    prop: Property,
    viewer: Optional[User] = None,
    saved_ids: Optional[set] = None,
    include_full_address: bool = False,
) -> Dict[str, Any]:
    images = [
        {
            "id": img.id,
            "url": img.url,
            "media_type": img.media_type,
            "caption": img.caption,
            "sort_order": img.sort_order,
        }
        for img in (prop.images or [])
    ]
    amenities = [a.name for a in (prop.amenities or [])]
    ver = prop.verification
    verification_details = {
        "status": prop.verification_status,
        "email_verified": ver.email_verified if ver else False,
        "phone_verified": ver.phone_verified if ver else False,
        "identity_verified": ver.identity_verified if ver else False,
        "ownership_docs_submitted": ver.ownership_docs_submitted if ver else False,
        "ownership_auth_reviewed": ver.ownership_auth_reviewed if ver else False,
        "builder_credentials_reviewed": ver.builder_credentials_reviewed if ver else False,
        "moderation_reviewed": ver.moderation_reviewed if ver else False,
        "visit_confirmed": ver.visit_confirmed if ver else False,
        "disclaimer": ver.disclaimer_text
        if ver
        else "Verification indicators reflect checks completed by RAJ ASSOCIATES and do not guarantee legal title clearance or structural safety.",
    }
    is_owner_or_admin = viewer and (viewer.id == prop.owner_id or viewer.role == "admin")
    price_per_sqft = round(prop.price / prop.built_up_area_sqft, 2) if prop.built_up_area_sqft else 0.0

    owner_name = prop.owner.full_name if prop.owner else "Property Owner"
    owner_role = prop.owner.role if prop.owner else "owner"
    org_name = prop.organization.name if prop.organization else None

    return {
        "id": prop.id,
        "owner_id": prop.owner_id,
        "owner_name": owner_name,
        "owner_role": owner_role,
        "organization_id": prop.organization_id,
        "organization_name": org_name,
        "country": prop.country,
        "city": prop.city,
        "locality": prop.locality,
        "address": prop.address_full if (include_full_address or is_owner_or_admin) else prop.address_masked,
        "address_masked": prop.address_masked,
        "latitude": prop.latitude,
        "longitude": prop.longitude,
        "title": prop.title,
        "description": prop.description,
        "category": prop.category,
        "property_group": prop.property_group,
        "listing_type": prop.listing_type,
        "price": prop.price,
        "price_period": prop.price_period,
        "currency": prop.currency,
        "currency_symbol": "₹" if prop.country == "IN" else "د.إ",
        "price_per_sqft": price_per_sqft,
        "bedrooms": prop.bedrooms,
        "bathrooms": prop.bathrooms,
        "built_up_area_sqft": prop.built_up_area_sqft,
        "carpet_area_sqft": prop.carpet_area_sqft,
        "furnishing_status": prop.furnishing_status,
        "parking_spaces": prop.parking_spaces,
        "availability_status": prop.availability_status,
        "available_from": prop.available_from,
        "maintenance_charges": prop.maintenance_charges,
        "security_deposit": prop.security_deposit,
        "nearby_transit": prop.nearby_transit,
        "transit_distance_m": prop.transit_distance_m,
        "country_specific_data": prop.country_specific_data or {},
        "project_name": prop.project_name,
        "total_units": prop.total_units,
        "available_units": prop.available_units,
        "verification_status": prop.verification_status,
        "verification": verification_details,
        "is_featured": prop.is_featured,
        "suspicious_price_flag": prop.suspicious_price_flag,
        "views_count": prop.views_count,
        "images": images,
        "amenities": amenities,
        "owner_contact_available": True,
        "is_saved": (prop.id in saved_ids) if saved_ids else False,
        "created_at": prop.created_at.isoformat() if prop.created_at else None,
        "updated_at": prop.updated_at.isoformat() if prop.updated_at else None,
        "expires_at": prop.expires_at.isoformat() if prop.expires_at else None,
    }
