# RAJ ASSOCIATES — AI-Powered Broker-Free Real Estate Marketplace (India & UAE)

**Made by Raj** | Contact: `+91 8591296816` | `rajkumar20053773@gmail.com`  
**Positioning:** *"Your AI Real Estate Transaction Agent. No Unnecessary Brokers."*

> For a full plain-text walkthrough of the vision, 6 AI agents, covered cities in India & Dubai/UAE, security architecture, and earnings breakdown, see [`PROJECT_EXPLANATION.txt`](./PROJECT_EXPLANATION.txt).

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, React Hook Form + Zod.
- **Backend (`backend/`)**: FastAPI, SQLAlchemy 2.0, WebSockets (`/ws/conversations/{id}`), JWT RBAC (`seeker`, `owner`, `builder`, `admin`), Six-Agent AI Orchestrator (`Property Search`, `Owner`, `Negotiation`, `Verification`, `Visit`, `Transaction`).
- **Database**: 20+ normalized entities (`users`, `user_profiles`, `organizations`, `properties`, `property_images`, `property_amenities`, `property_verifications`, `saved_properties`, `search_preferences`, `conversations`, `messages`, `negotiation_offers`, `property_visits`, `transactions`, `commissions`, `payments`, `subscriptions`, `notifications`, `reports`, `audit_logs`, `country_configs`, `cities`, `commission_rules`, `agent_sessions`, `agent_turns`).

## Local Quick Start (Zero API Keys Required)

1. **Backend**:
   ```bash
   cd backend
   python3 -m uvicorn app.main:app --reload --port 8000
   ```
   The SQLite database (`raj_associates.db`) is automatically initialized and seeded with India & UAE properties and demo roles on startup.

2. **Frontend**:
   ```bash
   cd frontend
   npm run dev
   ```
   Open http://localhost:3000 and use the **Quick Role Demo Access** buttons on `/auth/login` (development mode) or Phone OTP (`+91` / `+971`).

## Running Tests
```bash
cd backend && python3 -m pytest -v
```
