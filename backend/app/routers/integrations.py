from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import User
from app.services.ai_agent_service import handle_agent_chat

router = APIRouter(prefix="/api/integrations", tags=["External Integrations"])


@router.get("/whatsapp/webhook")
def verify_whatsapp_webhook(
    hub_mode: Optional[str] = Query(None, alias="hub.mode"),
    hub_verify_token: Optional[str] = Query(None, alias="hub.verify_token"),
    hub_challenge: Optional[str] = Query(None, alias="hub.challenge"),
):
    expected_token = get_settings().WHATSAPP_VERIFY_TOKEN
    if hub_mode == "subscribe" and expected_token and hub_verify_token == expected_token and hub_challenge:
        return PlainTextResponse(content=hub_challenge, status_code=200)
    raise HTTPException(status_code=403, detail="Invalid WhatsApp webhook verification token")


@router.post("/whatsapp/webhook")
async def whatsapp_incoming_message(request: Request, db: Session = Depends(get_db)):
    """
    Handles WhatsApp Business Cloud API payloads (and simplified test payloads):
    { "from": "+919820112233", "text": "2BHK in Powai under 45k", "country_context": "IN" }
    """
    body = await request.json()

    sender_phone = body.get("from", "")
    text_body = body.get("text", "")
    country_ctx = body.get("country_context")

    # Support official Meta Cloud API nested entry structure too
    if "entry" in body and isinstance(body["entry"], list):
        try:
            msg = body["entry"][0]["changes"][0]["value"]["messages"][0]
            sender_phone = msg.get("from", "")
            text_body = msg.get("text", {}).get("body", "")
        except (KeyError, IndexError, TypeError):
            pass

    if not text_body:
        return {"status": "ignored", "reason": "No text message found"}

    if not country_ctx:
        country_ctx = "AE" if str(sender_phone).lstrip("+").startswith("971") else "IN"

    user = db.query(User).filter(User.phone.ilike(f"%{str(sender_phone)[-10:]}%")).first() if sender_phone else None
    result = handle_agent_chat(
        db=db,
        message=text_body,
        user=user,
        guest_token=f"wa-{sender_phone}" if sender_phone else "wa-guest",
        country_context=country_ctx,
    )

    cards = result["payload"].get("property_cards", [])[:3]
    lines = [result["reply"].replace("**", "*")]
    for idx, c in enumerate(cards, start=1):
        sym = c["currency_symbol"]
        lines.append(f"\n{idx}. *{c['title']}* ({c['locality']}, {c['city']}) — {sym}{c['price']:,.0f}")

    return {
        "channel": "whatsapp",
        "to": sender_phone,
        "session_id": result["session_id"],
        "whatsapp_reply_text": "\n".join(lines),
        "property_cards": cards,
    }
