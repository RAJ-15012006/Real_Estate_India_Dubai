import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CountryConfig(Base):
    __tablename__ = "country_configs"

    code = Column(String(4), primary_key=True)  # IN, AE
    name = Column(String(100), nullable=False)
    currency_code = Column(String(8), nullable=False)  # INR, AED
    currency_symbol = Column(String(8), nullable=False)  # ₹, د.إ
    phone_prefix = Column(String(10), nullable=False)  # +91, +971
    phone_regex = Column(String(120), nullable=False)
    area_unit = Column(String(20), default="sq.ft")
    listing_fields_schema = Column(JSON, default=dict)  # Country-specific legal/regulatory fields
    verification_workflow = Column(JSON, default=list)
    payment_provider = Column(String(50), nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class City(Base):
    __tablename__ = "cities"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    country_code = Column(String(4), ForeignKey("country_configs.code"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    slug = Column(String(100), nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    popular_localities = Column(JSON, default=list)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class CommissionRule(Base):
    __tablename__ = "commission_rules"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    country_code = Column(String(4), ForeignKey("country_configs.code"), nullable=False, index=True)
    rule_type = Column(String(40), nullable=False)  # rental_service_fee, purchase_fee, owner_premium, builder_plan, featured_promo
    name = Column(String(120), nullable=False)
    fee_mode = Column(String(20), nullable=False)  # flat, percentage
    amount = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False)
    description = Column(Text, default="")
    is_active = Column(Boolean, default=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(30), nullable=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="seeker", index=True)  # seeker, owner, builder, admin
    full_name = Column(String(150), nullable=False)
    country_code = Column(String(4), default="IN")
    email_verified = Column(Boolean, default=False)
    phone_verified = Column(Boolean, default=False)
    identity_verified = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    is_suspended = Column(Boolean, default=False)
    blocked_user_ids = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    organization = relationship("Organization", back_populates="owner", uselist=False)
    properties = relationship("Property", back_populates="owner")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    avatar_url = Column(String(500), nullable=True)
    preferred_country = Column(String(4), default="IN")
    preferred_city = Column(String(100), nullable=True)
    bio = Column(Text, default="")
    kyc_document_ref = Column(String(500), nullable=True)  # Protected path, never exposed publicly
    kyc_status = Column(String(30), default="unverified")
    preferred_currency = Column(String(8), default="INR")
    notification_channels = Column(JSON, default=lambda: {"in_app": True, "email": True, "push": False})
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="profile")


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    owner_user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    org_type = Column(String(30), default="builder")  # builder, property_management
    country_code = Column(String(4), nullable=False)
    registration_number = Column(String(120), nullable=True)  # RERA / DED license
    website = Column(String(300), nullable=True)
    description = Column(Text, default="")
    credentials_verified = Column(Boolean, default=False)
    verification_status = Column(String(30), default="verification_pending")
    subscription_tier = Column(String(30), default="free")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    owner = relationship("User", back_populates="organization")
    properties = relationship("Property", back_populates="organization")


class Property(Base):
    __tablename__ = "properties"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=True, index=True)
    country = Column(String(4), nullable=False, index=True)  # IN, AE
    city = Column(String(100), nullable=False, index=True)
    locality = Column(String(150), nullable=False, index=True)
    address_masked = Column(String(255), nullable=False)
    address_full = Column(String(500), nullable=False)  # Controlled visibility
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)

    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(40), nullable=False, index=True)  # apartment, flat, studio, villa, bungalow, independent_house, penthouse, duplex, pg_shared, office, retail_shop, warehouse, commercial_building, coworking
    property_group = Column(String(20), nullable=False, default="residential")  # residential, commercial
    listing_type = Column(String(10), nullable=False, index=True)  # rent, sale
    price = Column(Float, nullable=False, index=True)
    price_period = Column(String(20), default="month")  # month, year, total
    currency = Column(String(8), nullable=False)
    bedrooms = Column(Integer, default=0, index=True)
    bathrooms = Column(Integer, default=1)
    built_up_area_sqft = Column(Float, nullable=False)
    carpet_area_sqft = Column(Float, nullable=True)
    furnishing_status = Column(String(30), default="semi_furnished")  # unfurnished, semi_furnished, furnished
    parking_spaces = Column(Integer, default=0)
    availability_status = Column(String(30), default="available", index=True)  # available, under_negotiation, rented, sold, paused, draft
    available_from = Column(String(40), default="Immediate")
    maintenance_charges = Column(Float, default=0.0)
    security_deposit = Column(Float, default=0.0)

    # Transit & proximity metadata for AI ranking/comparison
    nearby_transit = Column(String(255), default="")
    transit_distance_m = Column(Integer, nullable=True)
    country_specific_data = Column(JSON, default=dict)  # e.g., RERA ID, Trakheesi permit, Ejari eligible, society NOC
    project_name = Column(String(200), nullable=True)  # For Builder projects
    total_units = Column(Integer, nullable=True)
    available_units = Column(Integer, nullable=True)

    # Anti-fraud & verification
    verification_status = Column(String(40), default="verification_pending", index=True)
    # unverified, verification_pending, partially_verified, verified_under_defined_checks, rejected, suspended
    is_featured = Column(Boolean, default=False)
    duplicate_signature = Column(String(255), index=True)
    suspicious_price_flag = Column(Boolean, default=False)
    moderation_notes = Column(Text, default="")
    views_count = Column(Integer, default=0)

    created_at = Column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    owner = relationship("User", back_populates="properties")
    organization = relationship("Organization", back_populates="properties")
    images = relationship("PropertyImage", back_populates="property", cascade="all, delete-orphan", order_by="PropertyImage.sort_order")
    amenities = relationship("PropertyAmenity", back_populates="property", cascade="all, delete-orphan")
    verification = relationship("PropertyVerification", back_populates="property", uselist=False, cascade="all, delete-orphan")


Index("ix_properties_search", Property.country, Property.city, Property.listing_type, Property.availability_status, Property.price)


class PropertyImage(Base):
    __tablename__ = "property_images"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String(600), nullable=False)
    media_type = Column(String(20), default="image")  # image, video
    caption = Column(String(200), default="")
    image_hash = Column(String(128), nullable=True, index=True)  # For duplicate image detection
    sort_order = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    property = relationship("Property", back_populates="images")


class PropertyAmenity(Base):
    __tablename__ = "property_amenities"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(80), nullable=False, index=True)

    property = relationship("Property", back_populates="amenities")


class PropertyVerification(Base):
    __tablename__ = "property_verifications"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), unique=True, nullable=False)
    email_verified = Column(Boolean, default=False)
    phone_verified = Column(Boolean, default=False)
    identity_verified = Column(Boolean, default=False)
    ownership_docs_submitted = Column(Boolean, default=False)
    ownership_auth_reviewed = Column(Boolean, default=False)
    builder_credentials_reviewed = Column(Boolean, default=False)
    moderation_reviewed = Column(Boolean, default=False)
    visit_confirmed = Column(Boolean, default=False)
    protected_doc_refs = Column(JSON, default=list)  # Never included in public API responses
    reviewer_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    review_notes = Column(Text, default="")
    disclaimer_text = Column(
        Text,
        default="Verification indicators reflect checks completed by RAJ ASSOCIATES and do not guarantee legal title clearance, ownership validity, or structural safety.",
    )
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    property = relationship("Property", back_populates="verification")


class SavedProperty(Base):
    __tablename__ = "saved_properties"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    property_id = Column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class SearchPreference(Base):
    __tablename__ = "search_preferences"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String(200), nullable=False)
    natural_query = Column(Text, default="")
    country = Column(String(4), default="IN")
    city = Column(String(100), nullable=True)
    locality = Column(String(150), nullable=True)
    listing_type = Column(String(10), nullable=True)  # rent, sale
    category = Column(String(40), nullable=True)
    max_budget = Column(Float, nullable=True)
    min_bedrooms = Column(Integer, nullable=True)
    furnishing_status = Column(String(30), nullable=True)
    required_amenities = Column(JSON, default=list)
    alert_channels = Column(JSON, default=lambda: ["in_app", "email"])
    is_active = Column(Boolean, default=True)
    last_matched_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False, index=True)
    seeker_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    initiated_by_ai = Column(Boolean, default=True)
    seeker_authorized_contact_share = Column(Boolean, default=False)
    owner_authorized_contact_share = Column(Boolean, default=False)
    status = Column(String(20), default="active")  # active, closed, escalated
    last_message_at = Column(DateTime(timezone=True), default=utcnow)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan", order_by="Message.created_at")


class Message(Base):
    __tablename__ = "messages"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    conversation_id = Column(String(36), ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = Column(String(36), ForeignKey("users.id"), nullable=True)  # Null if AI system mediator
    sender_type = Column(String(20), default="user")  # user, ai_agent, system
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    conversation = relationship("Conversation", back_populates="messages")


class NegotiationOffer(Base):
    __tablename__ = "negotiation_offers"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False, index=True)
    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=True)
    seeker_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    asking_price = Column(Float, nullable=False)
    offered_price = Column(Float, nullable=False)
    counter_price = Column(Float, nullable=True)
    currency = Column(String(8), nullable=False)
    status = Column(String(30), default="pending_owner")
    # pending_owner, countered, accepted, rejected, expired, escalated_human
    last_action_by = Column(String(20), default="seeker")
    ai_summary = Column(Text, default="")
    history = Column(JSON, default=list)  # [{actor, action, amount, note, timestamp}]
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class PropertyVisit(Base):
    __tablename__ = "property_visits"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=False, index=True)
    seeker_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    preferred_date = Column(String(30), nullable=False)
    preferred_time_slot = Column(String(40), nullable=False)
    visit_mode = Column(String(20), default="in_person")  # in_person, live_video
    status = Column(String(20), default="requested")  # requested, confirmed, rescheduled, completed, cancelled
    notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=True, index=True)
    payer_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    transaction_type = Column(String(40), nullable=False)  # rental_service_fee, purchase_service_fee, owner_premium, builder_subscription, featured_promotion
    country_code = Column(String(4), nullable=False)
    gross_amount = Column(Float, nullable=False)
    service_fee = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False)
    status = Column(String(30), default="pending")  # pending, completed, refunded, failed
    receipt_number = Column(String(60), unique=True, nullable=False)
    fee_disclosure = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Commission(Base):
    __tablename__ = "commissions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    transaction_id = Column(String(36), ForeignKey("transactions.id"), nullable=False, index=True)
    rule_id = Column(String(36), ForeignKey("commission_rules.id"), nullable=True)
    country_code = Column(String(4), nullable=False)
    calculated_amount = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False)
    status = Column(String(20), default="recorded")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Payment(Base):
    __tablename__ = "payments"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    transaction_id = Column(String(36), ForeignKey("transactions.id"), nullable=False, index=True)
    provider = Column(String(40), nullable=False)  # razorpay, network_international, stripe_test
    provider_order_id = Column(String(120), nullable=False)
    provider_payment_id = Column(String(120), nullable=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False)
    status = Column(String(30), default="created")  # created, authorized, captured, refunded, failed
    raw_payload = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False, index=True)
    organization_id = Column(String(36), ForeignKey("organizations.id"), nullable=True)
    plan_name = Column(String(60), nullable=False)  # owner_premium_monthly, builder_growth_monthly, builder_enterprise_annual
    country_code = Column(String(4), nullable=False)
    price = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False)
    status = Column(String(20), default="active")  # active, cancelled, expired
    starts_at = Column(DateTime(timezone=True), default=utcnow)
    ends_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    category = Column(String(40), nullable=False)  # alert_match, negotiation, message, visit, verification, payment
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    link_url = Column(String(300), nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class Report(Base):
    __tablename__ = "reports"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    reporter_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    property_id = Column(String(36), ForeignKey("properties.id"), nullable=True)
    reported_user_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    reason = Column(String(100), nullable=False)  # fake_listing, broker_impersonation, duplicate, suspicious_price, spam, harassment
    details = Column(Text, default="")
    status = Column(String(30), default="open")  # open, investigating, resolved, dismissed
    resolution_notes = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    actor_id = Column(String(36), ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False, index=True)
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(String(36), nullable=True)
    details = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AgentSession(Base):
    __tablename__ = "agent_sessions"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=True, index=True)
    guest_token = Column(String(64), nullable=True, index=True)
    country_context = Column(String(4), default="IN")
    memory_summary = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    turns = relationship("AgentTurn", back_populates="session", cascade="all, delete-orphan", order_by="AgentTurn.created_at")


class AgentTurn(Base):
    __tablename__ = "agent_turns"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    session_id = Column(String(36), ForeignKey("agent_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String(20), nullable=False)  # user, assistant
    content = Column(Text, nullable=False)
    structured_payload = Column(JSON, default=dict)  # property cards, comparison table, offer card, contact prompt, visit prompt
    created_at = Column(DateTime(timezone=True), default=utcnow)

    session = relationship("AgentSession", back_populates="turns")
