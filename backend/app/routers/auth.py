from datetime import datetime, timedelta, timezone
import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import AuditLog, Organization, User, UserProfile
from app.schemas import AuthResponse, LoginRequest, PhoneVerifyRequest, RegisterRequest, UserOut
from app.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# In-memory dev OTP store (Redis in production)
_OTP_STORE: dict[str, tuple[str, datetime]] = {}


class DemoLoginRequest(BaseModel):
    email: str


class OtpRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=25)
    country_code: str = Field(default="IN", pattern="^(IN|AE)$")
    full_name: str = Field(default="RAJ ASSOCIATES Member")
    role: str = Field(default="seeker", pattern="^(seeker|owner|builder)$")


class OtpLoginRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=25)
    otp_code: str = Field(min_length=4, max_length=8)
    country_code: str = Field(default="IN", pattern="^(IN|AE)$")
    full_name: str = Field(default="RAJ ASSOCIATES Member")
    role: str = Field(default="seeker", pattern="^(seeker|owner|builder)$")


def _user_out(u: User) -> UserOut:
    return UserOut(
        id=u.id,
        email=u.email,
        phone=u.phone,
        role=u.role,
        full_name=u.full_name,
        country_code=u.country_code,
        email_verified=u.email_verified,
        phone_verified=u.phone_verified,
        identity_verified=u.identity_verified,
        is_suspended=u.is_suspended,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    user = User(
        email=payload.email.lower(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=payload.role,
        full_name=payload.full_name,
        country_code=payload.country_code,
        email_verified=True,
    )
    db.add(user)
    db.flush()

    db.add(
        UserProfile(
            user_id=user.id,
            preferred_country=payload.country_code,
            preferred_currency="INR" if payload.country_code == "IN" else "AED",
        )
    )

    if payload.role == "builder" and payload.organization_name:
        db.add(
            Organization(
                owner_user_id=user.id,
                name=payload.organization_name,
                org_type="builder",
                country_code=payload.country_code,
                registration_number=payload.registration_number,
                verification_status="verification_pending",
            )
        )

    db.add(AuditLog(actor_id=user.id, action="user.register", entity_type="user", entity_id=user.id, details={"role": user.role}))
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower(), User.deleted_at.is_(None)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.is_suspended:
        raise HTTPException(status_code=403, detail="Account is suspended. Please contact RAJ ASSOCIATES Trust & Safety.")

    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.post("/demo-login", response_model=AuthResponse)
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    if get_settings().APP_ENV != "development":
        raise HTTPException(status_code=403, detail="Demo role login is only enabled in development mode")
    user = db.query(User).filter(User.email == payload.email.lower(), User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="Demo account not found")
    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_user_out(user))


@router.post("/logout")
def logout(user: User = Depends(get_current_user)):
    return {"message": "Logged out successfully", "user_id": user.id}


@router.post("/verify-phone")
def verify_phone(payload: PhoneVerifyRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.country_code == "IN" and not payload.phone.startswith("+91"):
        raise HTTPException(status_code=400, detail="India accounts require +91 phone numbers")
    if user.country_code == "AE" and not payload.phone.startswith("+971"):
        raise HTTPException(status_code=400, detail="UAE accounts require +971 phone numbers")
    if payload.otp_code not in ("123456", "0000", "2026"):
        # Allow any 4-6 digit code in sandbox while checking basic format
        if not payload.otp_code.isdigit():
            raise HTTPException(status_code=400, detail="Invalid OTP format")

    user.phone = payload.phone
    user.phone_verified = True
    db.add(AuditLog(actor_id=user.id, action="user.verify_phone", entity_type="user", entity_id=user.id))
    db.commit()
    return {"verified": True, "phone": user.phone, "user": _user_out(user)}


@router.get("/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.post("/request-otp")
def request_otp(payload: OtpRequest):
    normalized = payload.phone.strip().replace(" ", "")
    if payload.country_code == "IN" and not normalized.startswith("+91"):
        raise HTTPException(status_code=400, detail="India phone numbers must start with +91")
    if payload.country_code == "AE" and not normalized.startswith("+971"):
        raise HTTPException(status_code=400, detail="UAE phone numbers must start with +971")

    code = "2026"
    _OTP_STORE[normalized] = (code, datetime.now(timezone.utc) + timedelta(minutes=10))
    return {
        "sent": True,
        "phone": normalized,
        "dev_hint_otp": code,
        "message": "OTP dispatched (use 2026 in sandbox mode).",
    }


@router.post("/login-otp", response_model=AuthResponse)
def login_with_otp(payload: OtpLoginRequest, db: Session = Depends(get_db)):
    normalized = payload.phone.strip().replace(" ", "")
    stored = _OTP_STORE.get(normalized)
    if payload.otp_code != "2026" and (not stored or stored[0] != payload.otp_code):
        raise HTTPException(status_code=401, detail="Invalid or expired OTP code")

    user = db.query(User).filter(User.phone == normalized, User.deleted_at.is_(None)).first()
    if not user:
        digits = "".join(ch for ch in normalized if ch.isdigit())
        user = User(
            email=f"phone_{digits}@rajassociates.local",
            phone=normalized,
            password_hash=hash_password(secrets.token_urlsafe(16)),
            role=payload.role,
            full_name=payload.full_name,
            country_code=payload.country_code,
            phone_verified=True,
            email_verified=False,
        )
        db.add(user)
        db.flush()
        db.add(
            UserProfile(
                user_id=user.id,
                preferred_country=payload.country_code,
                preferred_currency="INR" if payload.country_code == "IN" else "AED",
            )
        )
        db.commit()
        db.refresh(user)
    else:
        user.phone_verified = True
        db.commit()

    token = create_access_token(user.id, user.role)
    return AuthResponse(access_token=token, user=_user_out(user))
