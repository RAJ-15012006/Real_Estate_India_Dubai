import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import (
    AuditLog,
    Commission,
    CommissionRule,
    Notification,
    Payment,
    Property,
    Subscription,
    Transaction,
    User,
)
from app.schemas import CheckoutRequest
from app.services.auth_service import get_current_user

router = APIRouter(tags=["Monetization & Payments"])
settings = get_settings()


def _provider_for_country(country_code: str) -> str:
    return settings.PAYMENT_PROVIDER_IN if country_code == "IN" else settings.PAYMENT_PROVIDER_AE


@router.get("/api/payments/rules")
def list_commission_rules(country: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(CommissionRule).filter(CommissionRule.is_active.is_(True))
    if country:
        q = q.filter(CommissionRule.country_code == country.upper())
    rules = q.all()
    return {
        "items": [
            {
                "id": r.id,
                "country_code": r.country_code,
                "rule_type": r.rule_type,
                "name": r.name,
                "fee_mode": r.fee_mode,
                "amount": r.amount,
                "currency": r.currency,
                "description": r.description,
                "is_active": r.is_active,
            }
            for r in rules
        ]
    }


@router.post("/api/payments/checkout")
def checkout(payload: CheckoutRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rule = (
        db.query(CommissionRule)
        .filter(
            CommissionRule.country_code == payload.country_code,
            CommissionRule.rule_type == payload.transaction_type,
            CommissionRule.is_active.is_(True),
        )
        .first()
    )
    if not rule:
        raise HTTPException(status_code=404, detail="No active pricing rule found for this transaction type and country")

    base_amount = payload.base_amount or 0.0
    if payload.property_id and base_amount == 0:
        prop = db.query(Property).filter(Property.id == payload.property_id).first()
        if prop:
            base_amount = prop.price

    fee = round(base_amount * (rule.amount / 100.0), 2) if rule.fee_mode == "percentage" else rule.amount
    sym = "₹" if rule.currency == "INR" else "د.إ"
    provider = _provider_for_country(payload.country_code)
    receipt = f"KYR-{payload.country_code}-{uuid.uuid4().hex[:8].upper()}"

    disclosure = (
        f"Transparent RAJ ASSOCIATES service fee ({rule.name}): {sym}{fee:,.2f} ({rule.currency}) via {provider}. "
        "RAJ ASSOCIATES does not hold informal escrow deposits; rent/purchase consideration settles directly between parties or through licensed escrow."
    )

    tx = Transaction(
        property_id=payload.property_id,
        payer_id=user.id,
        transaction_type=payload.transaction_type,
        country_code=payload.country_code,
        gross_amount=fee,
        service_fee=fee,
        currency=rule.currency,
        status="completed",
        receipt_number=receipt,
        fee_disclosure=disclosure,
    )
    db.add(tx)
    db.flush()

    comm = Commission(
        transaction_id=tx.id,
        rule_id=rule.id,
        country_code=payload.country_code,
        calculated_amount=fee,
        currency=rule.currency,
        status="recorded",
    )
    db.add(comm)

    payment = Payment(
        transaction_id=tx.id,
        provider=provider,
        provider_order_id=f"ord_{uuid.uuid4().hex[:12]}",
        provider_payment_id=f"pay_{uuid.uuid4().hex[:12]}",
        amount=fee,
        currency=rule.currency,
        status="captured",
        raw_payload={"mode": "sandbox_adapter", "provider": provider},
    )
    db.add(payment)

    if payload.transaction_type in ("owner_premium", "builder_plan"):
        db.add(
            Subscription(
                user_id=user.id,
                plan_name=payload.plan_name or rule.name,
                country_code=payload.country_code,
                price=fee,
                currency=rule.currency,
                status="active",
                starts_at=datetime.now(timezone.utc),
                ends_at=datetime.now(timezone.utc) + timedelta(days=30),
            )
        )

    db.add(
        Notification(
            user_id=user.id,
            category="payment",
            title=f"Payment Receipt {receipt}",
            body=f"Paid {sym}{fee:,.2f} for {rule.name}.",
            link_url="/payments",
        )
    )
    db.add(AuditLog(actor_id=user.id, action="payment.checkout", entity_type="transaction", entity_id=tx.id, details={"receipt": receipt}))
    db.commit()

    return {
        "transaction_id": tx.id,
        "receipt_number": receipt,
        "provider": provider,
        "amount": fee,
        "currency": rule.currency,
        "status": tx.status,
        "fee_disclosure": disclosure,
    }


@router.post("/api/payments/webhook")
async def payment_webhook(request: Request, db: Session = Depends(get_db)):
    body = await request.json()
    order_id = body.get("provider_order_id")
    new_status = body.get("status", "captured")
    if order_id:
        payment = db.query(Payment).filter(Payment.provider_order_id == order_id).first()
        if payment:
            payment.status = new_status
            tx = db.query(Transaction).filter(Transaction.id == payment.transaction_id).first()
            if tx:
                tx.status = "completed" if new_status == "captured" else new_status
            db.commit()
    return {"received": True}


@router.get("/api/payments/history")
def payment_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(Transaction)
    if user.role != "admin":
        q = q.filter(Transaction.payer_id == user.id)
    txs = q.order_by(Transaction.created_at.desc()).all()
    subs = db.query(Subscription).filter(Subscription.user_id == user.id).all()
    return {
        "transactions": [
            {
                "id": t.id,
                "transaction_type": t.transaction_type,
                "country_code": t.country_code,
                "amount": t.gross_amount,
                "currency": t.currency,
                "status": t.status,
                "receipt_number": t.receipt_number,
                "fee_disclosure": t.fee_disclosure,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in txs
        ],
        "subscriptions": [
            {
                "id": s.id,
                "plan_name": s.plan_name,
                "country_code": s.country_code,
                "price": s.price,
                "currency": s.currency,
                "status": s.status,
                "ends_at": s.ends_at.isoformat() if s.ends_at else None,
            }
            for s in subs
        ],
    }


@router.post("/api/payments/{transaction_id}/refund")
def refund_transaction(transaction_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tx = db.query(Transaction).filter(Transaction.id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if tx.payer_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized")
    tx.status = "refunded"
    payment = db.query(Payment).filter(Payment.transaction_id == tx.id).first()
    if payment:
        payment.status = "refunded"
    db.commit()
    return {"transaction_id": tx.id, "status": "refunded"}
