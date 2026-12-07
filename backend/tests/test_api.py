import os
import secrets
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
os.environ["DATABASE_URL"] = "sqlite:///./test_raj_associates.db"
TEST_WA_TOKEN = secrets.token_hex(8)
os.environ["WHATSAPP_VERIFY_TOKEN"] = TEST_WA_TOKEN

import pytest
from fastapi.testclient import TestClient
from app.config import get_settings
get_settings.cache_clear()
from app.main import app


@pytest.fixture(scope="module")
def client():
    if os.path.exists("./test_raj_associates.db"):
        os.remove("./test_raj_associates.db")
    with TestClient(app) as c:
        yield c
    if os.path.exists("./test_raj_associates.db"):
        os.remove("./test_raj_associates.db")


def _login(client, email):
    r = client.post("/api/auth/demo-login", json={"email": email})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_health_and_locations(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["markets"] == ["IN", "AE"]

    locs = client.get("/api/config/locations")
    assert locs.status_code == 200
    data = locs.json()
    assert len(data["countries"]) == 2
    city_names = {c["name"] for c in data["cities"]}
    assert {"Mumbai", "Pune", "Ahmedabad", "Bengaluru", "Delhi NCR", "Hyderabad", "Dubai", "Abu Dhabi", "Sharjah"}.issubset(city_names)


def test_ai_agent_discovery_india_and_uae(client):
    # India discovery prompt from Master Build Prompt
    r_in = client.post(
        "/api/agent/chat",
        json={
            "message": "I want to rent a furnished 2BHK in Powai, Mumbai, under ₹45,000, with parking and a gym.",
            "country_context": "IN",
        },
    )
    assert r_in.status_code == 200, r_in.text
    payload = r_in.json()["payload"]
    assert len(payload["property_cards"]) >= 1
    assert payload["property_cards"][0]["city"] == "Mumbai"
    assert payload["property_cards"][0]["price"] <= 45000

    # UAE discovery prompt
    r_ae = client.post(
        "/api/agent/chat",
        json={
            "message": "Find me a furnished 1BHK apartment under AED 70,000 annually in Dubai Marina",
            "country_context": "AE",
        },
    )
    assert r_ae.status_code == 200, r_ae.text
    cards_ae = r_ae.json()["payload"]["property_cards"]
    assert len(cards_ae) >= 1
    assert cards_ae[0]["country"] == "AE"
    assert cards_ae[0]["city"] == "Dubai"


def test_ai_compare_and_negotiation_consent_flow(client):
    token_seeker = _login(client, "aarav.seeker@rajassociates.ai")
    token_owner = _login(client, "priya.owner@rajassociates.ai")

    # Compare
    comp = client.post(
        "/api/agent/compare",
        json={"property_ids": ["prop-in-mum-01", "prop-in-mum-02"], "preferences": "closer to metro and lower rent"},
    )
    assert comp.status_code == 200
    assert len(comp.json()["analysis"]["rows"]) == 2

    # Negotiate without consent -> asks consent
    neg_prompt = client.post(
        "/api/agent/negotiate",
        headers={"Authorization": f"Bearer {token_seeker}"},
        json={"property_id": "prop-in-mum-01", "offered_price": 31000, "consent_confirmed": False},
    )
    assert neg_prompt.status_code == 200
    assert neg_prompt.json()["payload"]["offer_prompt"]["requires_consent"] is True

    # Negotiate with consent -> creates offer
    neg_submit = client.post(
        "/api/agent/negotiate",
        headers={"Authorization": f"Bearer {token_seeker}"},
        json={"property_id": "prop-in-mum-01", "offered_price": 31000, "consent_confirmed": True},
    )
    assert neg_submit.status_code == 200
    offer_id = neg_submit.json()["payload"]["offer_prompt"]["offer_id"]

    # Owner counters offer
    cnt = client.post(
        f"/api/offers/{offer_id}/counter",
        headers={"Authorization": f"Bearer {token_owner}"},
        json={"counter_price": 32500, "note": "Can agree at 32.5k for 11 months."},
    )
    assert cnt.status_code == 200
    assert cnt.json()["status"] == "countered"
    assert cnt.json()["counter_price"] == 32500


def test_property_create_never_auto_verifies_and_admin_can_add_city(client):
    token_owner = _login(client, "priya.owner@rajassociates.ai")
    token_admin = _login(client, "admin@rajassociates.ai")

    created = client.post(
        "/api/properties",
        headers={"Authorization": f"Bearer {token_owner}"},
        json={
            "country": "IN",
            "city": "Mumbai",
            "locality": "Worli",
            "address_masked": "Worli Sea Face, Mumbai",
            "address_full": "Flat 1201, Sea View Tower, Worli, Mumbai 400018",
            "latitude": 19.0176,
            "longitude": 72.8162,
            "title": "Sea-Facing 2BHK Apartment in Worli",
            "description": "Direct owner bright 2BHK flat with covered parking and sea breeze.",
            "category": "apartment",
            "listing_type": "rent",
            "price": 75000,
            "price_period": "month",
            "bedrooms": 2,
            "bathrooms": 2,
            "built_up_area_sqft": 1100,
            "ownership_doc_submitted": True,
            "amenities": ["Parking", "Lift"],
        },
    )
    assert created.status_code == 201, created.text
    # Crucial security/trust rule: never mark verified merely on doc upload
    assert created.json()["verification_status"] == "verification_pending"

    # Admin adds a new city without code changes
    city_resp = client.post(
        "/api/admin/cities",
        headers={"Authorization": f"Bearer {token_admin}"},
        json={"country_code": "IN", "name": "Chennai", "latitude": 13.0827, "longitude": 80.2707, "popular_localities": ["Adyar", "OMR"]},
    )
    assert city_resp.status_code == 201
    assert city_resp.json()["name"] == "Chennai"


def test_payments_checkout_and_receipt(client):
    token_seeker = _login(client, "aarav.seeker@rajassociates.ai")
    chk = client.post(
        "/api/payments/checkout",
        headers={"Authorization": f"Bearer {token_seeker}"},
        json={"transaction_type": "rental_service_fee", "country_code": "IN", "property_id": "prop-in-mum-01"},
    )
    assert chk.status_code == 200, chk.text
    assert chk.json()["amount"] == 499.0
    assert chk.json()["currency"] == "INR"
    assert chk.json()["receipt_number"].startswith("KYR-IN-")


def test_otp_login_and_whatsapp_webhook(client):
    req = client.post("/api/auth/request-otp", json={"phone": "+919820112233", "country_code": "IN"})
    assert req.status_code == 200
    assert req.json()["sent"] is True

    login = client.post("/api/auth/login-otp", json={"phone": "+919820112233", "otp_code": "2026", "country_code": "IN"})
    assert login.status_code == 200
    assert login.json()["user"]["phone_verified"] is True

    # WhatsApp verify & incoming message
    ver = client.get(f"/api/integrations/whatsapp/webhook?hub.mode=subscribe&hub.verify_token={TEST_WA_TOKEN}&hub.challenge=12345")
    assert ver.status_code == 200
    assert ver.text == "12345"

    wa = client.post(
        "/api/integrations/whatsapp/webhook",
        json={"from": "+919820112233", "text": "2BHK apartment in Andheri West near metro under ₹35,000"},
    )
    assert wa.status_code == 200
    assert len(wa.json()["property_cards"]) >= 1


def test_media_and_protected_kyc_vault_access(client):
    token_owner = _login(client, "priya.owner@rajassociates.ai")
    token_seeker = _login(client, "aarav.seeker@rajassociates.ai")
    token_admin = _login(client, "admin@rajassociates.ai")

    # Public media upload by owner
    up = client.post(
        "/api/uploads/media",
        headers={"Authorization": f"Bearer {token_owner}"},
        files={"file": ("living.png", b"fake-png-bytes", "image/png")},
    )
    assert up.status_code == 200
    pub_url = up.json()["url"]
    assert client.get(pub_url).status_code == 200

    # Protected KYC doc upload (only admin can download from vault)
    doc = client.post(
        "/api/uploads/kyc?property_id=prop-in-mum-01",
        headers={"Authorization": f"Bearer {token_owner}"},
        files={"file": ("deed.pdf", b"%PDF-1.4 sample", "application/pdf")},
    )
    assert doc.status_code == 200
    ref = doc.json()["protected_ref"]

    # Seeker/Owner must be blocked from vault download
    assert client.get(f"/api/uploads/admin/vault/{ref}", headers={"Authorization": f"Bearer {token_seeker}"}).status_code == 403
    assert client.get(f"/api/uploads/admin/vault/{ref}", headers={"Authorization": f"Bearer {token_admin}"}).status_code == 200


def test_agent_status_no_api_key_required(client):
    st = client.get("/api/agent/status")
    assert st.status_code == 200
    data = st.json()
    assert data["provider"] in ("local", "ollama", "openai")
    if data["provider"] == "local":
        assert data["requires_api_key"] is False
