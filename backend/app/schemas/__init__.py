from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

EMAIL_PATTERN = r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$"


class RegisterRequest(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN)
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)
    role: str = Field(default="seeker", pattern="^(seeker|owner|builder)$")
    phone: Optional[str] = None
    country_code: str = Field(default="IN", pattern="^(IN|AE)$")
    organization_name: Optional[str] = None
    registration_number: Optional[str] = None


class LoginRequest(BaseModel):
    email: str = Field(pattern=EMAIL_PATTERN)
    password: str


class PhoneVerifyRequest(BaseModel):
    phone: str
    otp_code: str = Field(min_length=4, max_length=8)


class UserOut(BaseModel):
    id: str
    email: str
    phone: Optional[str] = None
    role: str
    full_name: str
    country_code: str
    email_verified: bool
    phone_verified: bool
    identity_verified: bool
    is_suspended: bool


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class PropertyImageIn(BaseModel):
    url: str
    media_type: str = "image"
    caption: str = ""
    sort_order: int = 0


class PropertyCreate(BaseModel):
    country: str = Field(pattern="^(IN|AE)$")
    city: str
    locality: str
    address_masked: str
    address_full: str
    latitude: float
    longitude: float
    title: str = Field(min_length=5, max_length=255)
    description: str = Field(min_length=15)
    category: str
    property_group: str = Field(default="residential", pattern="^(residential|commercial)$")
    listing_type: str = Field(pattern="^(rent|sale)$")
    price: float = Field(gt=0)
    price_period: str = Field(default="month", pattern="^(month|year|total)$")
    bedrooms: int = Field(default=0, ge=0)
    bathrooms: int = Field(default=1, ge=0)
    built_up_area_sqft: float = Field(gt=0)
    carpet_area_sqft: Optional[float] = None
    furnishing_status: str = Field(default="semi_furnished")
    parking_spaces: int = Field(default=0, ge=0)
    availability_status: str = Field(default="available")
    available_from: str = "Immediate"
    maintenance_charges: float = 0.0
    security_deposit: float = 0.0
    nearby_transit: str = ""
    transit_distance_m: Optional[int] = None
    country_specific_data: Dict[str, Any] = Field(default_factory=dict)
    project_name: Optional[str] = None
    total_units: Optional[int] = None
    available_units: Optional[int] = None
    amenities: List[str] = Field(default_factory=list)
    images: List[PropertyImageIn] = Field(default_factory=list)
    ownership_doc_submitted: bool = False


class PropertyUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    price_period: Optional[str] = None
    furnishing_status: Optional[str] = None
    parking_spaces: Optional[int] = None
    availability_status: Optional[str] = None
    available_from: Optional[str] = None
    maintenance_charges: Optional[float] = None
    security_deposit: Optional[float] = None
    nearby_transit: Optional[str] = None
    transit_distance_m: Optional[int] = None
    amenities: Optional[List[str]] = None
    images: Optional[List[PropertyImageIn]] = None
    is_featured: Optional[bool] = None
    available_units: Optional[int] = None


class AgentChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: Optional[str] = None
    guest_token: Optional[str] = None
    country_context: str = Field(default="IN", pattern="^(IN|AE)$")
    action_context: Optional[Dict[str, Any]] = None


class AgentSearchRequest(BaseModel):
    query: str
    country: Optional[str] = None
    limit: int = 8


class AgentCompareRequest(BaseModel):
    property_ids: List[str] = Field(min_length=2, max_length=5)
    preferences: Optional[str] = ""


class AgentNegotiateRequest(BaseModel):
    property_id: str
    offered_price: float = Field(gt=0)
    consent_confirmed: bool = False
    note: str = ""


class AgentContactOwnerRequest(BaseModel):
    property_id: str
    consent_confirmed: bool = False
    custom_message: Optional[str] = None


class ConversationCreate(BaseModel):
    property_id: str
    initial_message: str
    authorize_contact_share: bool = False


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=3000)


class OfferCreate(BaseModel):
    property_id: str
    offered_price: float = Field(gt=0)
    note: str = ""


class OfferCounter(BaseModel):
    counter_price: float = Field(gt=0)
    note: str = ""


class OfferDecision(BaseModel):
    note: str = ""


class VisitCreate(BaseModel):
    property_id: str
    preferred_date: str
    preferred_time_slot: str
    visit_mode: str = Field(default="in_person", pattern="^(in_person|live_video)$")
    notes: str = ""


class VisitStatusUpdate(BaseModel):
    status: str = Field(pattern="^(confirmed|rescheduled|completed|cancelled)$")
    preferred_date: Optional[str] = None
    preferred_time_slot: Optional[str] = None


class AlertCreate(BaseModel):
    label: str
    natural_query: str = ""
    country: str = Field(default="IN", pattern="^(IN|AE)$")
    city: Optional[str] = None
    locality: Optional[str] = None
    listing_type: Optional[str] = None
    category: Optional[str] = None
    max_budget: Optional[float] = None
    min_bedrooms: Optional[int] = None
    furnishing_status: Optional[str] = None
    required_amenities: List[str] = Field(default_factory=list)
    alert_channels: List[str] = Field(default_factory=lambda: ["in_app", "email"])


class CheckoutRequest(BaseModel):
    transaction_type: str
    country_code: str = Field(pattern="^(IN|AE)$")
    property_id: Optional[str] = None
    plan_name: Optional[str] = None
    base_amount: Optional[float] = None


class VerificationUpdate(BaseModel):
    verification_status: str
    email_verified: Optional[bool] = None
    phone_verified: Optional[bool] = None
    identity_verified: Optional[bool] = None
    ownership_docs_submitted: Optional[bool] = None
    ownership_auth_reviewed: Optional[bool] = None
    builder_credentials_reviewed: Optional[bool] = None
    moderation_reviewed: Optional[bool] = None
    visit_confirmed: Optional[bool] = None
    review_notes: str = ""


class ReportCreate(BaseModel):
    property_id: Optional[str] = None
    reported_user_id: Optional[str] = None
    reason: str
    details: str = ""


class CityCreate(BaseModel):
    country_code: str = Field(pattern="^(IN|AE)$")
    name: str
    latitude: float
    longitude: float
    popular_localities: List[str] = Field(default_factory=list)


class CommissionRuleUpdate(BaseModel):
    fee_mode: Optional[str] = None
    amount: Optional[float] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None
