import json
import math
import re
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session, joinedload
from app.config import get_settings
from app.models import (
    AgentSession,
    AgentTurn,
    City,
    Conversation,
    Message,
    NegotiationOffer,
    Notification,
    Property,
    SavedProperty,
    SearchPreference,
    User,
)
from app.services.property_serializer import serialize_property

settings = get_settings()

SYSTEM_PROMPT = """You are RAJ ASSOCIATES AI Property Assistant (Made by Raj), an intelligent AI Real Estate Transaction Agent operating on a property marketplace in India and the UAE.

Your responsibility is to help people rent, buy, sell, and list properties directly with owners and verified builders without unnecessary traditional brokers, coordinating six specialized functions: Property Search, Owner Listing, Negotiation, Verification, Visit Scheduling, and Transaction Organization.

Core rules:
1. ALWAYS retrieve live listings, prices, availability, and verification statuses from database tools. NEVER invent properties, prices, or verification results.
2. Explain why each recommended property matches the user's requirements and highlight trade-offs clearly when comparing properties.
3. Ask concise follow-up questions if essential criteria (such as city, rent vs buy, or budget) are missing.
4. Obtain explicit user consent before sending offers or outreach messages to property owners.
5. Never accept binding legal agreements, sign contracts, make financial commitments, or transfer money without explicit human authorization.
6. Verification indicators reflect checks completed by RAJ ASSOCIATES and do not guarantee title clearance or structural safety."""

AMENITY_SYNONYMS = {
    "parking": ["parking", "car park", "garage"],
    "gym": ["gym", "fitness", "workout"],
    "swimming pool": ["pool", "swimming"],
    "24x7 security": ["security", "gated", "cctv", "guard"],
    "lift": ["lift", "elevator"],
    "power backup": ["power backup", "generator", "dg"],
    "chiller-free": ["chiller free", "chiller-free"],
    "balcony": ["balcony", "terrace", "deck"],
    "co-working lounge": ["coworking", "co-working"],
    "clubhouse": ["clubhouse", "club"],
    "private beach": ["beach", "beachfront"],
}

CATEGORY_KEYWORDS = {
    "studio": ["studio"],
    "villa": ["villa"],
    "penthouse": ["penthouse"],
    "duplex": ["duplex"],
    "bungalow": ["bungalow"],
    "independent_house": ["independent house", "independent home"],
    "pg_shared": ["pg", "paying guest", "shared"],
    "office": ["office", "workspace"],
    "retail_shop": ["shop", "retail", "showroom"],
    "warehouse": ["warehouse", "godown"],
    "commercial_building": ["commercial building"],
    "coworking": ["coworking", "co-working"],
    "flat": ["flat"],
    "apartment": ["apartment", "bhk", "1bhk", "2bhk", "3bhk", "4bhk"],
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return r * 2 * math.asin(math.sqrt(a))


def parse_natural_query(query: str, db: Session, default_country: str = "IN") -> Dict[str, Any]:
    text = query.lower()
    extracted: Dict[str, Any] = {
        "country": None,
        "city": None,
        "locality": None,
        "listing_type": None,
        "category": None,
        "bedrooms": None,
        "max_budget": None,
        "min_budget": None,
        "furnishing_status": None,
        "amenities": [],
        "near_metro": False,
        "intent": "search",
    }

    # Intent detection
    if any(w in text for w in ["notify me", "alert me", "create alert", "whenever"]):
        extracted["intent"] = "alert"
    elif any(w in text for w in ["negotiate", "offer ", "counter", "lower the price", "bring the price down"]):
        extracted["intent"] = "negotiate"
    elif any(w in text for w in ["compare", "versus", " vs "]):
        extracted["intent"] = "compare"
    elif any(w in text for w in ["contact owner", "message owner", "reach out", "ask owner", "schedule visit", "book visit"]):
        extracted["intent"] = "contact_owner"
    elif any(w in text for w in ["recommend", "for me", "personalized", "suggestions"]):
        extracted["intent"] = "recommend"

    # Country / currency detection
    if any(k in text for k in ["aed", "dirham", "uae", "dubai", "abu dhabi", "sharjah", "marina", "downtown", "palm jumeirah", "business bay", "reem"]):
        extracted["country"] = "AE"
    elif any(k in text for k in ["₹", "inr", "rs", "rupee", "lakh", "lac", "crore", "cr", "india", "mumbai", "pune", "ahmedabad", "bengaluru", "bangalore", "delhi", "ncr", "gurugram", "hyderabad", "powai", "andheri", "bandra", "indiranagar"]):
        extracted["country"] = "IN"
    else:
        extracted["country"] = default_country

    # City & locality lookup from live City table (supports admin-added cities!)
    cities = db.query(City).filter(City.is_active.is_(True)).all()
    for c in cities:
        cname = c.name.lower()
        if cname in text or (cname == "bengaluru" and "bangalore" in text) or (cname == "delhi ncr" and any(x in text for x in ["delhi", "gurugram", "gurgaon", "noida"])):
            extracted["city"] = c.name
            extracted["country"] = c.country_code
        for loc in (c.popular_localities or []):
            if loc.lower() in text:
                extracted["locality"] = loc
                extracted["city"] = c.name
                extracted["country"] = c.country_code
                break

    # Rent vs Sale
    if any(k in text for k in ["rent", "lease", "per month", "/month", "monthly", "annually", "per year", "tenant"]):
        extracted["listing_type"] = "rent"
    elif any(k in text for k in ["buy", "purchase", "sale", "invest", "freehold"]):
        extracted["listing_type"] = "sale"

    # Bedrooms
    bhk_match = re.search(r"(\d)\s*(?:bhk|bed|bedroom|br)\b", text)
    if bhk_match:
        extracted["bedrooms"] = int(bhk_match.group(1))
    elif "studio" in text:
        extracted["bedrooms"] = 0
        extracted["category"] = "studio"

    # Category
    if not extracted["category"]:
        for cat, kws in CATEGORY_KEYWORDS.items():
            if any(kw in text for kw in kws):
                extracted["category"] = cat
                break

    # Furnishing
    if "semi-furnished" in text or "semi furnished" in text:
        extracted["furnishing_status"] = "semi_furnished"
    elif "unfurnished" in text:
        extracted["furnishing_status"] = "unfurnished"
    elif "furnished" in text:
        extracted["furnishing_status"] = "furnished"

    # Budget parsing
    cr_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:cr|crore)\b", text)
    lakh_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:lakh|lac|l)\b", text)
    num_match = re.search(r"(?:under|below|max|budget|upto|up to|to|offer|for|₹|aed|rs\.?)?\s*([₹]?\s*\d[\d,]*(?:\.\d+)?)\s*(k)?", text)

    if cr_match:
        extracted["max_budget"] = float(cr_match.group(1)) * 10000000
    elif lakh_match:
        extracted["max_budget"] = float(lakh_match.group(1)) * 100000
    else:
        # Look for explicit currency / under / below / k numbers (avoid capturing 2 from 2BHK)
        budget_patterns = [
            r"(?:under|below|max|budget|upto|up to|around|at|to|offer)\s*(?:₹|aed|inr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?",
            r"(?:₹|aed|inr)\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?",
            r"(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:aed|per month|/month|monthly|annually|per year)",
        ]
        for pat in budget_patterns:
            m = re.search(pat, text)
            if m:
                val = float(m.group(1).replace(",", ""))
                if m.group(2) == "k":
                    val *= 1000
                # Ignore tiny integers like 1/2/3 unless clearly currency
                if val >= 1000:
                    extracted["max_budget"] = val
                    break

    # Amenities & transit
    for canon, syns in AMENITY_SYNONYMS.items():
        if any(s in text for s in syns):
            extracted["amenities"].append(canon)
    if any(k in text for k in ["metro", "tram", "transit", "station"]):
        extracted["near_metro"] = True

    return extracted


def search_properties_from_db(
    db: Session,
    filters: Dict[str, Any],
    viewer: Optional[User] = None,
    limit: int = 6,
) -> List[Tuple[Property, float, List[str]]]:
    query = (
        db.query(Property)
        .options(
            joinedload(Property.images),
            joinedload(Property.amenities),
            joinedload(Property.verification),
            joinedload(Property.owner),
            joinedload(Property.organization),
        )
        .filter(
            Property.deleted_at.is_(None),
            Property.availability_status == "available",
            Property.verification_status.notin_(["rejected", "suspended"]),
        )
    )

    if filters.get("country"):
        query = query.filter(Property.country == filters["country"])
    if filters.get("city"):
        query = query.filter(Property.city.ilike(f"%{filters['city']}%"))
    if filters.get("listing_type"):
        query = query.filter(Property.listing_type == filters["listing_type"])

    candidates = query.all()

    # Fallback: if city had no results, widen to country
    if not candidates and filters.get("city"):
        q2 = (
            db.query(Property)
            .options(
                joinedload(Property.images),
                joinedload(Property.amenities),
                joinedload(Property.verification),
                joinedload(Property.owner),
                joinedload(Property.organization),
            )
            .filter(
                Property.deleted_at.is_(None),
                Property.availability_status == "available",
                Property.verification_status.notin_(["rejected", "suspended"]),
            )
        )
        if filters.get("country"):
            q2 = q2.filter(Property.country == filters["country"])
        if filters.get("listing_type"):
            q2 = q2.filter(Property.listing_type == filters["listing_type"])
        candidates = q2.all()

    scored: List[Tuple[Property, float, List[str]]] = []
    req_locality = (filters.get("locality") or "").lower()
    req_budget = filters.get("max_budget")
    req_beds = filters.get("bedrooms")
    req_furn = filters.get("furnishing_status")
    req_cat = filters.get("category")
    req_amenities = [a.lower() for a in (filters.get("amenities") or [])]
    near_metro = filters.get("near_metro", False)
    raw_query_tokens = {
        tok
        for tok in re.findall(r"[a-z]{3,}", (filters.get("_raw_query") or "").lower())
        if tok not in {"want", "with", "under", "near", "the", "and", "for", "find", "show", "flat", "home", "apartment", "rent", "buy"}
    }

    for prop in candidates:
        score = 50.0
        reasons: List[str] = []

        if raw_query_tokens:
            doc_blob = f"{prop.title} {prop.description} {prop.locality} {prop.nearby_transit or ''} {' '.join(a.name for a in (prop.amenities or []))}".lower()
            sem_hits = [t for t in raw_query_tokens if t in doc_blob]
            if sem_hits:
                score += min(18.0, len(sem_hits) * 4.5)
                if not reasons:
                    reasons.append(f"Matches keywords: {', '.join(sem_hits[:3])}")

        if req_locality:
            if req_locality in prop.locality.lower():
                score += 25
                reasons.append(f"Located directly in {prop.locality}")
            else:
                score -= 10

        if req_beds is not None:
            if prop.bedrooms == req_beds:
                score += 18
                reasons.append(f"Exact {req_beds}BHK configuration" if req_beds > 0 else "Studio configuration match")
            elif abs(prop.bedrooms - req_beds) == 1:
                score += 4
            else:
                score -= 15

        if req_cat and prop.category == req_cat:
            score += 8

        if req_budget:
            if prop.price <= req_budget:
                headroom = round(((req_budget - prop.price) / req_budget) * 100)
                score += 22
                reasons.append(f"Within budget ({headroom}% below your cap)" if headroom > 0 else "Meets your budget cap")
            elif prop.price <= req_budget * 1.15:
                score += 5
                reasons.append("Slightly above budget (eligible for AI negotiation)")
            else:
                score -= 25

        if req_furn:
            if prop.furnishing_status == req_furn:
                score += 12
                reasons.append(f"{prop.furnishing_status.replace('_', ' ').title()}")
            else:
                score -= 6

        prop_amenities = {a.name.lower() for a in (prop.amenities or [])}
        if prop.parking_spaces > 0:
            prop_amenities.add("parking")

        matched_ams = []
        for am in req_amenities:
            if any(am in pa for pa in prop_amenities):
                matched_ams.append(am.title())
                score += 7
        if matched_ams:
            reasons.append(f"Includes {', '.join(matched_ams)}")

        if near_metro and prop.transit_distance_m is not None:
            if prop.transit_distance_m <= 800:
                score += 14
                reasons.append(f"Walkable transit: {prop.nearby_transit}")
            elif prop.transit_distance_m <= 2000:
                score += 6
                reasons.append(f"Near transit: {prop.nearby_transit}")

        if prop.verification_status == "verified_under_defined_checks":
            score += 10
            reasons.append("Verified under RAJ ASSOCIATES checks")

        if prop.is_featured:
            score += 3

        scored.append((prop, score, reasons[:4]))

    scored.sort(key=lambda item: item[1], reverse=True)
    return scored[:limit]


def build_comparison_analysis(props: List[Property], preferences: str = "") -> Dict[str, Any]:
    rows = []
    for p in props:
        currency_sym = "₹" if p.country == "IN" else "د.إ"
        pps = round(p.price / p.built_up_area_sqft, 2) if p.built_up_area_sqft else 0.0
        rows.append(
            {
                "id": p.id,
                "title": p.title,
                "locality": f"{p.locality}, {p.city}",
                "price": p.price,
                "price_display": f"{currency_sym}{p.price:,.0f}/{p.price_period}" if p.listing_type == "rent" else f"{currency_sym}{p.price:,.0f}",
                "built_up_area_sqft": p.built_up_area_sqft,
                "price_per_sqft": f"{currency_sym}{pps:,.1f}/sq.ft",
                "bedrooms_bathrooms": f"{p.bedrooms} Bed / {p.bathrooms} Bath",
                "furnishing": p.furnishing_status.replace("_", " ").title(),
                "maintenance": f"{currency_sym}{p.maintenance_charges:,.0f}",
                "nearby_transit": p.nearby_transit or "N/A",
                "transit_distance_m": p.transit_distance_m,
                "amenities": [a.name for a in (p.amenities or [])],
                "freshness_days": max(0, (datetime.now(timezone.utc) - (p.updated_at.replace(tzinfo=timezone.utc) if p.updated_at and p.updated_at.tzinfo is None else (p.updated_at or datetime.now(timezone.utc)))).days),
                "verification_status": p.verification_status,
            }
        )

    best_value = min(props, key=lambda x: x.price / max(x.built_up_area_sqft, 1))
    closest_transit = min(props, key=lambda x: x.transit_distance_m if x.transit_distance_m is not None else 99999)
    most_amenities = max(props, key=lambda x: len(x.amenities or []))

    tradeoffs = [
        f"**Lowest cost per sq.ft**: {best_value.title} ({best_value.locality}) offers the best space-to-price ratio.",
        f"**Best transit access**: {closest_transit.title} is closest to public transport ({closest_transit.nearby_transit or 'local hub'}).",
        f"**Richest amenities**: {most_amenities.title} includes {len(most_amenities.amenities or [])} listed amenities.",
    ]
    if preferences:
        tradeoffs.append(f"Evaluated against your stated priority: \"{preferences}\".")

    if best_value.id != closest_transit.id:
        summary = (
            f"Compared {len(props)} live properties side by side. Rather than a single winner, choose "
            f"**{best_value.title}** if value-per-sq.ft matters most, or **{closest_transit.title}** if daily transit convenience is your top priority."
        )
    elif most_amenities.id != best_value.id:
        summary = (
            f"Compared {len(props)} live properties side by side. **{best_value.title}** leads on value-per-sq.ft and transit access, "
            f"while **{most_amenities.title}** offers the richest amenity package ({len(most_amenities.amenities or [])} amenities)."
        )
    else:
        summary = (
            f"Compared {len(props)} live properties side by side. **{best_value.title}** stands out on value-per-sq.ft, transit, and amenities — "
            f"compare lease flexibility and deposit terms in the table below before making an offer."
        )
    return {
        "summary": summary,
        "tradeoffs": tradeoffs,
        "rows": rows,
    }


def _optional_llm_polish(user_message: str, structured_facts: Dict[str, Any]) -> Optional[str]:
    provider = (settings.LLM_PROVIDER or "local").lower()
    prompt_user = (
        f"User request: {user_message}\n\n"
        f"Grounded database facts (JSON, do NOT invent anything outside these facts):\n"
        f"{json.dumps(structured_facts, default=str)[:3500]}\n\n"
        "Write a concise, helpful, trustworthy response summarizing these grounded results and next steps."
    )

    # 1. Free Local Ollama Support (no API key needed)
    if provider == "ollama":
        try:
            import httpx

            resp = httpx.post(
                f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/chat",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "stream": False,
                    "options": {"temperature": 0.3},
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": prompt_user},
                    ],
                },
                timeout=8.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                content = data.get("message", {}).get("content")
                if content:
                    return content
        except Exception:
            return None

    # 2. Optional OpenAI Support
    if provider == "openai" or settings.OPENAI_API_KEY:
        if not settings.OPENAI_API_KEY:
            return None
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.OPENAI_API_KEY)
            resp = client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                temperature=0.3,
                max_tokens=320,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": prompt_user},
                ],
            )
            return resp.choices[0].message.content
        except Exception:
            return None

    return None


def get_ai_engine_status() -> Dict[str, Any]:
    provider = (settings.LLM_PROVIDER or "local").lower()
    if provider == "ollama":
        return {
            "provider": "ollama",
            "model": settings.OLLAMA_MODEL,
            "base_url": settings.OLLAMA_BASE_URL,
            "requires_api_key": False,
            "label": f"Ollama ({settings.OLLAMA_MODEL}) + Grounded DB",
        }
    if settings.OPENAI_API_KEY:
        return {
            "provider": "openai",
            "model": settings.OPENAI_MODEL,
            "requires_api_key": True,
            "label": f"OpenAI ({settings.OPENAI_MODEL}) + Grounded DB",
        }
    return {
        "provider": "local",
        "model": "grounded-nlp-v1",
        "requires_api_key": False,
        "label": "Local Grounded AI (No API Key)",
    }


def handle_agent_chat(
    db: Session,
    message: str,
    user: Optional[User],
    session_id: Optional[str] = None,
    guest_token: Optional[str] = None,
    country_context: str = "IN",
    action_context: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    # Retrieve or create session
    session: Optional[AgentSession] = None
    if session_id:
        session = db.query(AgentSession).filter(AgentSession.id == session_id).first()
    if not session:
        session = AgentSession(
            user_id=user.id if user else None,
            guest_token=guest_token,
            country_context=country_context,
            memory_summary={},
        )
        db.add(session)
        db.flush()

    # Save user turn
    db.add(AgentTurn(session_id=session.id, role="user", content=message, structured_payload={}))

    # Merge memory with newly parsed requirements
    parsed = parse_natural_query(message, db, default_country=country_context or session.country_context)
    memory = dict(session.memory_summary or {})
    memory["_raw_query"] = message
    for key in ["country", "city", "locality", "listing_type", "category", "bedrooms", "max_budget", "furnishing_status"]:
        if parsed.get(key) is not None:
            memory[key] = parsed[key]
    if parsed.get("amenities"):
        memory["amenities"] = list(set((memory.get("amenities") or []) + parsed["amenities"]))
    if parsed.get("near_metro"):
        memory["near_metro"] = True

    action_ctx = action_context or {}
    intent = action_ctx.get("intent") or parsed["intent"]

    saved_ids = set()
    if user:
        saved_ids = {sp.property_id for sp in db.query(SavedProperty).filter(SavedProperty.user_id == user.id).all()}

    payload: Dict[str, Any] = {
        "type": "discovery",
        "extracted_filters": memory,
        "property_cards": [],
        "comparison": None,
        "offer_prompt": None,
        "outreach_prompt": None,
        "alert_created": None,
        "suggested_followups": [],
    }
    reply_text = ""

    # 1. Handle Alert creation
    if intent == "alert":
        if user:
            alert = SearchPreference(
                user_id=user.id,
                label=f"{memory.get('city') or memory.get('country')} Alert ({memory.get('bedrooms', '')}BHK)".strip(),
                natural_query=message,
                country=memory.get("country") or country_context,
                city=memory.get("city"),
                locality=memory.get("locality"),
                listing_type=memory.get("listing_type") or "rent",
                category=memory.get("category"),
                max_budget=memory.get("max_budget"),
                min_bedrooms=memory.get("bedrooms"),
                furnishing_status=memory.get("furnishing_status"),
                required_amenities=memory.get("amenities") or [],
                alert_channels=["in_app", "email"],
            )
            db.add(alert)
            db.flush()
            payload["type"] = "alert_created"
            payload["alert_created"] = {"id": alert.id, "label": alert.label, "channels": alert.alert_channels}
            reply_text = f"I've saved a personalized alert: **{alert.label}**. You'll be notified via in-app notifications and email as soon as matching verified listings go live."
        else:
            reply_text = "I can set up that automated property alert for you — please sign in first so I can deliver in-app and email notifications to your account."

    # 2. Handle Negotiation initiation
    elif intent == "negotiate":
        prop_id = action_ctx.get("property_id") or memory.get("last_property_id")
        target_prop = db.query(Property).filter(Property.id == prop_id).first() if prop_id else None
        if not target_prop:
            # Try finding top match from context
            matches = search_properties_from_db(db, memory, viewer=user, limit=1)
            target_prop = matches[0][0] if matches else None

        if target_prop and parsed.get("max_budget"):
            offered_amt = parsed["max_budget"]
            sym = "₹" if target_prop.country == "IN" else "د.إ"
            if action_ctx.get("consent_confirmed") and user:
                offer = NegotiationOffer(
                    property_id=target_prop.id,
                    seeker_id=user.id,
                    owner_id=target_prop.owner_id,
                    asking_price=target_prop.price,
                    offered_price=offered_amt,
                    currency=target_prop.currency,
                    status="pending_owner",
                    last_action_by="seeker",
                    ai_summary=f"AI-assisted offer of {sym}{offered_amt:,.0f} submitted against asking {sym}{target_prop.price:,.0f}.",
                    history=[
                        {
                            "actor": "seeker",
                            "action": "initial_offer",
                            "amount": offered_amt,
                            "note": action_ctx.get("note", "Submitted via AI Property Assistant"),
                            "timestamp": datetime.now(timezone.utc).isoformat(),
                        }
                    ],
                    expires_at=datetime.now(timezone.utc) + timedelta(days=3),
                )
                db.add(offer)
                db.add(
                    Notification(
                        user_id=target_prop.owner_id,
                        category="negotiation",
                        title=f"New AI-Assisted Offer: {sym}{offered_amt:,.0f}",
                        body=f"An interested party offered {sym}{offered_amt:,.0f} against your asking price of {sym}{target_prop.price:,.0f} for {target_prop.title}.",
                        link_url="/negotiations",
                    )
                )
                db.flush()
                payload["type"] = "offer_submitted"
                payload["offer_prompt"] = {"offer_id": offer.id, "status": offer.status, "offered_price": offered_amt, "asking_price": target_prop.price, "currency": target_prop.currency, "property_id": target_prop.id, "property_title": target_prop.title, "requires_consent": False}
                reply_text = f"Your structured offer of **{sym}{offered_amt:,.0f}** for **{target_prop.title}** has been sent to the owner. They can accept, reject, or propose a counteroffer. No binding agreement is made without your explicit approval."
            else:
                payload["type"] = "offer_consent_required"
                payload["offer_prompt"] = {
                    "property_id": target_prop.id,
                    "property_title": target_prop.title,
                    "asking_price": target_prop.price,
                    "offered_price": offered_amt,
                    "currency": target_prop.currency,
                    "currency_symbol": sym,
                    "requires_consent": True,
                }
                reply_text = (
                    f"I can help you submit an offer of **{sym}{offered_amt:,.0f}** against the asking price of "
                    f"**{sym}{target_prop.price:,.0f}** for **{target_prop.title}**. Would you like me to send this proposal to the owner?"
                )
        else:
            reply_text = "Which property and target offer price would you like me to negotiate? Select a property card or include your desired amount (for example: \"Negotiate this to ₹35,000\")."

    # 3. Handle Owner Outreach
    elif intent == "contact_owner":
        prop_id = action_ctx.get("property_id") or memory.get("last_property_id")
        target_prop = db.query(Property).filter(Property.id == prop_id).first() if prop_id else None
        if target_prop:
            draft = action_ctx.get("custom_message") or (
                f"Hello, I am interested in your {target_prop.bedrooms}BHK {target_prop.category} in {target_prop.locality}, {target_prop.city}. "
                f"Is it currently available for {target_prop.listing_type}? Could you share the available visiting times?"
            )
            if action_ctx.get("consent_confirmed") and user:
                conv = Conversation(
                    property_id=target_prop.id,
                    seeker_id=user.id,
                    owner_id=target_prop.owner_id,
                    initiated_by_ai=True,
                )
                db.add(conv)
                db.flush()
                db.add(
                    Message(
                        conversation_id=conv.id,
                        sender_id=None,
                        sender_type="ai_agent",
                        content="RAJ ASSOCIATES AI Property Assistant initiated this direct conversation. Personal phone/email remains masked until authorized.",
                    )
                )
                db.add(Message(conversation_id=conv.id, sender_id=user.id, sender_type="user", content=draft))
                db.add(
                    Notification(
                        user_id=target_prop.owner_id,
                        category="message",
                        title=f"New Direct Enquiry: {target_prop.title}",
                        body=draft,
                        link_url="/messages",
                    )
                )
                payload["type"] = "outreach_sent"
                payload["outreach_prompt"] = {"conversation_id": conv.id, "property_id": target_prop.id, "message": draft, "requires_consent": False}
                reply_text = f"I've sent your enquiry directly to the owner of **{target_prop.title}** while keeping your personal contact details private. You can continue chatting in Messages."
            else:
                payload["type"] = "outreach_consent_required"
                payload["outreach_prompt"] = {
                    "property_id": target_prop.id,
                    "property_title": target_prop.title,
                    "draft_message": draft,
                    "requires_consent": True,
                }
                reply_text = f"Here is the direct message I've drafted for the owner of **{target_prop.title}**:\n\n> \"{draft}\"\n\nPlease confirm if you'd like me to send this now (your phone and email remain masked until you authorize disclosure)."
        else:
            reply_text = "Please select a property first so I can draft and route your message to the verified owner."

    # 4. Handle Comparison
    elif intent == "compare":
        prop_ids = action_ctx.get("property_ids") or memory.get("last_property_ids") or []
        props = (
            db.query(Property)
            .options(joinedload(Property.amenities), joinedload(Property.images), joinedload(Property.verification))
            .filter(Property.id.in_(prop_ids))
            .all()
            if len(prop_ids) >= 2
            else []
        )
        if len(props) < 2:
            matches = search_properties_from_db(db, memory, viewer=user, limit=3)
            props = [m[0] for m in matches]
        if len(props) >= 2:
            comp = build_comparison_analysis(props[:5], preferences=message)
            payload["type"] = "comparison"
            payload["comparison"] = comp
            payload["property_cards"] = [serialize_property(p, viewer=user, saved_ids=saved_ids) for p in props[:5]]
            reply_text = comp["summary"]
        else:
            reply_text = "I need at least 2 properties to compare. Try searching for a city or locality first, then click Compare."

    # 5. Personalized Recommendations or Discovery Search
    else:
        if intent == "recommend" and user:
            # Learn from saved properties & preferences
            saved_props = (
                db.query(Property)
                .join(SavedProperty, SavedProperty.property_id == Property.id)
                .filter(SavedProperty.user_id == user.id)
                .all()
            )
            if saved_props and not memory.get("city"):
                memory["country"] = saved_props[0].country
                memory["city"] = saved_props[0].city
                memory["listing_type"] = saved_props[0].listing_type
                memory["max_budget"] = saved_props[0].price * 1.15

        matches = search_properties_from_db(db, memory, viewer=user, limit=5)
        cards = []
        for prop, score, reasons in matches:
            serialized = serialize_property(prop, viewer=user, saved_ids=saved_ids)
            serialized["ai_match_score"] = round(min(99, max(45, score)))
            serialized["ai_match_reasons"] = reasons or ["Matches active marketplace inventory"]
            cards.append(serialized)

        if cards:
            memory["last_property_id"] = cards[0]["id"]
            memory["last_property_ids"] = [c["id"] for c in cards[:3]]

        payload["property_cards"] = cards

        missing = []
        if not memory.get("city"):
            missing.append("your preferred city or locality")
        if not memory.get("listing_type"):
            missing.append("whether you want to rent or buy")
        if not memory.get("max_budget"):
            missing.append("your target budget")

        if cards:
            top = cards[0]
            sym = "₹" if top["country"] == "IN" else "AED "
            price_fmt = f"{sym}{top['price']:,.0f}/{top['price_period']}" if top["listing_type"] == "rent" else f"{sym}{top['price']:,.0f}"
            intro = f"I found **{len(cards)} live matching {'property' if len(cards)==1 else 'properties'}** in our verified marketplace database."
            top_line = f"Top match: **{top['title']}** in {top['locality']}, {top['city']} at **{price_fmt}** ({'; '.join(top['ai_match_reasons'][:2])})."
            followup = (
                f"To narrow this further, could you share {' and '.join(missing[:2])}?"
                if missing
                else "You can compare any options side-by-side, ask me to negotiate an offer, or contact an owner directly."
            )
            reply_text = f"{intro}\n\n{top_line}\n\n{followup}"
        else:
            reply_text = "I searched our live database and didn't find an exact match for those filters yet. Would you like me to broaden the locality or save a property alert for you?"

        # Optional LLM polish (Ollama or OpenAI) using ONLY grounded facts
        if cards and ((settings.LLM_PROVIDER or "").lower() == "ollama" or settings.OPENAI_API_KEY):
            polished = _optional_llm_polish(
                message,
                {
                    "filters": memory,
                    "matches": [
                        {
                            "title": c["title"],
                            "location": f"{c['locality']}, {c['city']}",
                            "price": c["price"],
                            "currency": c["currency"],
                            "reasons": c["ai_match_reasons"],
                            "verification_status": c["verification_status"],
                        }
                        for c in cards[:3]
                    ],
                },
            )
            if polished:
                reply_text = polished

        payload["suggested_followups"] = [
            "Compare top 2 options",
            "Negotiate price on the top match",
            "Contact owner to schedule a visit",
            "Save an alert for this search",
        ]

    session.memory_summary = memory
    session.country_context = memory.get("country") or country_context

    assistant_turn = AgentTurn(
        session_id=session.id,
        role="assistant",
        content=reply_text,
        structured_payload=payload,
    )
    db.add(assistant_turn)
    db.commit()

    return {
        "session_id": session.id,
        "reply": reply_text,
        "payload": payload,
    }
