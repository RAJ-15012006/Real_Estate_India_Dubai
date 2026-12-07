import os
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import AuditLog, Property, PropertyVerification, User
from app.services.auth_service import get_current_user, require_roles

router = APIRouter(prefix="/api/uploads", tags=["Media & Protected Documents"])
settings = get_settings()

PUBLIC_MEDIA_DIR = Path(settings.UPLOAD_DIR) / "media"
PRIVATE_VAULT_DIR = Path(settings.UPLOAD_DIR) / "private_vault"
PUBLIC_MEDIA_DIR.mkdir(parents=True, exist_ok=True)
PRIVATE_VAULT_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_MEDIA_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov"}
ALLOWED_DOC_EXTS = {".pdf", ".jpg", ".jpeg", ".png"}


@router.post("/media")
async def upload_public_media(
    file: UploadFile = File(...),
    user: User = Depends(require_roles("owner", "builder", "admin")),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_MEDIA_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported media format '{ext}'. Allowed: {sorted(ALLOWED_MEDIA_EXTS)}")

    content = await file.read()
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 15MB limit")

    filename = f"{uuid.uuid4().hex}{ext}"
    dest = PUBLIC_MEDIA_DIR / filename
    dest.write_bytes(content)
    media_type = "video" if ext in {".mp4", ".mov"} else "image"

    return {
        "filename": filename,
        "url": f"/api/uploads/public/{filename}",
        "media_type": media_type,
        "size_bytes": len(content),
    }


@router.get("/public/{filename}")
def serve_public_media(filename: str):
    safe_name = Path(filename).name
    target = PUBLIC_MEDIA_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Media file not found")
    return FileResponse(target)


@router.post("/kyc")
async def upload_protected_kyc_or_ownership_doc(
    property_id: str | None = None,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_DOC_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported document format '{ext}'. Allowed: {sorted(ALLOWED_DOC_EXTS)}")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Document size exceeds 10MB limit")

    filename = f"vault_{user.id[:8]}_{uuid.uuid4().hex[:12]}{ext}"
    dest = PRIVATE_VAULT_DIR / filename
    dest.write_bytes(content)

    if property_id:
        prop = db.query(Property).filter(Property.id == property_id).first()
        if not prop or (prop.owner_id != user.id and user.role != "admin"):
            raise HTTPException(status_code=403, detail="Unauthorized to attach document to this property")
        ver = prop.verification
        if not ver:
            ver = PropertyVerification(property_id=prop.id)
            db.add(ver)
        refs = list(ver.protected_doc_refs or [])
        refs.append(filename)
        ver.protected_doc_refs = refs
        ver.ownership_docs_submitted = True
        # Note: never mark verified_under_defined_checks automatically on upload!

    if user.profile:
        user.profile.kyc_document_ref = filename
        user.profile.kyc_status = "pending_review"

    db.add(AuditLog(actor_id=user.id, action="upload.protected_doc", entity_type="document", details={"ref": filename}))
    db.commit()
    return {
        "stored": True,
        "protected_ref": filename,
        "note": "Stored in private vault; never exposed in public listing URLs. Pending admin review.",
    }


@router.get("/admin/vault/{filename}")
def download_protected_document(
    filename: str,
    admin: User = Depends(require_roles("admin")),
):
    safe_name = Path(filename).name
    target = PRIVATE_VAULT_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Protected document not found")
    return FileResponse(target)
