from collections import defaultdict
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import admin, agent, auth, communication, integrations, negotiation, notifications, payments, properties, uploads
from app.routers.communication import ws_manager
from app.services.seed_service import seed_database

settings = get_settings()

# Lightweight in-memory rate limiter (120 req/min per IP in dev; Redis in prod)
_rate_buckets = defaultdict(list)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="RAJ ASSOCIATES (Made by Raj) — AI-Powered Broker-Free Real Estate Marketplace for India & UAE",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    client_ip = request.client.host if request.client else "local"
    now = time.time()
    bucket = _rate_buckets[client_ip]
    _rate_buckets[client_ip] = [t for t in bucket if now - t < 60]
    if len(_rate_buckets[client_ip]) > 240:
        return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please wait a moment."})
    _rate_buckets[client_ip].append(now)
    return await call_next(request)


app.include_router(auth.router)
app.include_router(properties.router)
app.include_router(agent.router)
app.include_router(communication.router)
app.include_router(negotiation.router)
app.include_router(notifications.router)
app.include_router(payments.router)
app.include_router(admin.router)
app.include_router(uploads.router)
app.include_router(integrations.router)


@app.websocket("/ws/conversations/{conversation_id}")
async def conversation_ws(websocket: WebSocket, conversation_id: str):
    await ws_manager.connect(conversation_id, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            await ws_manager.broadcast(conversation_id, data)
    except WebSocketDisconnect:
        ws_manager.disconnect(conversation_id, websocket)


@app.get("/health")
def health():
    return {"status": "ok", "service": "raj-associates-api", "markets": ["IN", "AE"]}
