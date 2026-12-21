# INFLUN‘C’NEST — Empowering Creators. Protecting Brands

**INFLUN‘C’NEST** is an end-to-end milestone-based influencer sponsorship & escrow platform built with **Django REST Framework**, **MySQL**, and **React + Tailwind CSS**. Every sponsorship contract locks 100% of agreed funds upfront inside atomic transactional escrow and releases payouts across a verified **30% Draft Script / 70% Final Video** pipeline.

---

## Core Architecture & Features

### 1. 30% / 70% Escrow Shield (Atomic MySQL Transactions)
- All wallet mutations (`DEPOSIT`, `ESCROW_LOCK`, `MILESTONE_RELEASE`, `WITHDRAWAL`, `REFUND`) run inside `@transaction.atomic` with `Wallet.objects.select_for_update()` (and ordered row locks on dual-wallet transfers to prevent deadlocks).
- **Stage 0 (Accept Invite):** 100% of `agreed_amount` moves from Brand `available_balance` to `escrow_locked_balance`, auto-creating two milestones (`DRAFT_SCRIPT` 30%, `FINAL_VIDEO` 70%).
- **Stage 1 (30% Draft Script):** Brand approval transfers 30% directly from Brand `escrow_locked_balance` to Creator `available_balance`.
- **Stage 2 (70% Final Video):** Brand approval deducts the locked **10% platform fee**, transfers net remaining payout (`60%` of `agreed_amount`) to Creator `available_balance`, and marks the Collaboration `COMPLETED`.

### 2. Three Dedicated Portals
- **Brand Portal (`/brand`):** KPI dashboard, Launch Campaigns, Algorithmic Creator Discovery (`0–100 Match Score`), Invite Creators, Review Incoming Creator Promotion Requests (`APPLIED`), Escrow Wallet Top-Up & Ledger, Milestone Review Drawer (Approve or Request Revision), Dispute Escalation, and ReportLab PDF Invoice downloads.
- **Creator Portal (`/creator`):** Earnings & Escrow Pipeline KPIs, KYC Verification & Profile Editor, Browse Open Campaigns & Send Promotion Requests (`POST /api/campaigns/<id>/apply/`), Accept/Decline Brand Invites, Milestone URL Submissions, Bank Withdrawals & Ledger, and Dispute Escalation.
- **Secure Admin Console (`/admin` via `/admin/login`):** Credential-gated Administrator login (`POST /api/auth/admin-login/` requiring `ADMIN` + `is_staff`), Platform Escrow Volume & 10% Revenue Analytics (Recharts), Creator KYC Approval Queue (`VERIFIED` / `REJECTED`), Dispute Arbitration (`Refund Brand` vs `Release to Creator`), and Full Transaction Audit Ledger.

---

## Project Structure

```text
INFLUNCNEST/
├── README.md
├── backend/
│   ├── .env
│   ├── .env.example
│   ├── manage.py
│   ├── requirements.txt
│   ├── setup_db.py
│   ├── influncnest/        # settings.py (PyMySQL + SimpleJWT + CORS), urls.py
│   ├── accounts/           # User, BrandProfile, CreatorProfile, Wallet + post_save signal
│   └── campaigns/          # Campaign, Collaboration, Milestone, Dispute, WalletTransaction, ReportLab PDF, seed_data
└── frontend/
    ├── package.json
    ├── tailwind.config.js
    └── src/
        ├── api/axios.js    # JWT bearer attach + auto-refresh interceptor
        ├── context/AuthContext.jsx
        ├── components/     # Logo, Navbar, Modal, StatusBadge, ProtectedRoute
        └── pages/          # LandingPage, AuthPage, BrandDashboard, CreatorDashboard, AdminDashboard
```

---

## Quick Start & Stop (Windows 1-Click)

Double-click or run from the project root (`INFLUNCNEST/`):
- **Start everything (Backend + Frontend + Browser):** `start.bat`
- **Stop both servers cleanly:** `stop.bat`

---

## Manual Setup & Running Locally

### Backend (Django + MySQL)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
# Ensure backend/.env contains your MySQL credentials
.venv\Scripts\python setup_db.py
.venv\Scripts\python manage.py makemigrations
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed_data
.venv\Scripts\python manage.py runserver 8000
```

### Frontend (React + Vite + Tailwind)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173` in your browser.

---

## Demo Credentials (Pre-Seeded via `seed_data`)
One-click **Demo Login** buttons are built into both the Landing Page (`/`) and Auth Page (`/auth`):

| Role | Email | Password | Highlights |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@influncnest.com` | `Admin@123` | 2 Pending KYC creators, 1 Open Dispute ready to arbitrate |
| **Brand** | `brand@technova.in` | `Brand@123` | ₹2,50,000 available wallet, active 70% milestone waiting for review |
| **Creator** | `aarav.tech@influncnest.com` | `Creator@123` | Verified KYC, active collaboration + pending brand invite |

*(Additional seeded Brands: `brand@fitfuel.in`, `brand@flavorbox.in`, `brand@finedge.in` / `Brand@123`. Additional Creators across Tech, Food, Fitness, Finance, Lifestyle with password `Creator@123`.)*

---

## REST API Reference
- **Auth & Profiles:** `POST /api/auth/register/`, `POST /api/auth/login/`, `POST /api/auth/admin-login/`, `POST /api/auth/token/refresh/`, `GET /api/auth/me/`, `PATCH /api/auth/profile/`
- **Wallet:** `GET /api/wallet/`, `POST /api/wallet/deposit/`, `POST /api/wallet/withdraw/`
- **Discovery:** `GET /api/creators/?niche=&platform=&max_price=&search=`
- **Campaigns & Collaborations:** `GET/POST /api/campaigns/`, `POST /api/campaigns/<id>/invite/`, `POST /api/campaigns/<id>/apply/`, `GET /api/collaborations/`, `POST /api/collaborations/<id>/respond/`
- **Milestones & Disputes:** `POST /api/milestones/<id>/submit/`, `POST /api/milestones/<id>/review/`, `POST /api/collaborations/<id>/dispute/`, `GET /api/collaborations/<id>/invoice/`
- **Admin:** `GET /api/admin/overview/`, `PATCH /api/admin/creators/<id>/kyc/`, `POST /api/admin/disputes/<id>/resolve/`
