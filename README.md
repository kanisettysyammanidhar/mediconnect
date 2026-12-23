# MediConnect – Smart Hospital Appointment Booking & Doctor Management System

A full-stack, role-secured hospital appointment booking and doctor management platform connecting **Patients**, **Doctors**, and **Hospital Administrators** on a centralized REST architecture.

---

## Key Features

- **Three Isolated Portals** with strict Role-Based Access Control (RBAC):
  - **Patient Portal:** Registration (auto-generated `PAT2026xxxx` ID), verification, forgot/reset password, profile management, *Select Your Health Problem* across **13 medical departments**, symptom notes & report upload, specialist matching, step-by-step slot booking, unique `MED2026xxxx` registration number, live queue token & waiting time estimate, cancel/reschedule, printable slip, medical records, digital prescriptions, notifications, follow-ups, and doctor ratings.
  - **Doctor Portal:** Separate login + registration request (pending admin approval), assigned-only patient appointments, live patient queue (`Mark Arrived` -> `Start` -> `Complete`), consultation notes, follow-up date, secure patient document download, and structured digital prescriptions with optional file attachment.
  - **Hospital Administrator Portal:** Separate login, live KPI dashboard & department/weekly charts, patient account management, doctor approvals/CRUD, department management, hospital-wide appointment filters, live queue monitor, analytics, safe system settings & database health monitor, and immutable audit logs.
- **Database Integrity & Privacy:**
  - All 12 core relational tables (`users`, `patients`, `doctors`, `departments`, `appointments`, `doctor_availability`, `appointment_queue`, `medical_records`, `prescriptions`, `notifications`, `payments`, `audit_logs`) plus supporting tables for feedback, contact messages, and system settings.
  - Partial unique index preventing **double booking** of the same doctor + date + slot.
  - Cross-patient and cross-doctor access strictly blocked (`403 Forbidden`) and logged to `audit_logs`.
- **Integrations:**
  - **Google Maps** embed on Contact page (uses `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` when set, with zero-key embed fallback).
  - **Razorpay** online payment flow (live API when keys are set; safe sandbox demo verification when keys are blank).
  - **Email/SMS** notification hooks (in-app notifications always active; SMTP/Twilio enabled via `.env`).
  - **Medical Disclaimer:** Department selection assists specialist routing only and does not provide automated medical diagnoses.

---

## Folder Structure

```text
mediconnect/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entrypoint, CORS, security headers, seed
│   │   ├── config.py            # Environment settings
│   │   ├── database.py          # SQLAlchemy engine & session (PostgreSQL / SQLite dev)
│   │   ├── models.py            # All 12 core + 3 supporting ORM models
│   │   ├── schemas.py           # Pydantic v2 validation schemas
│   │   ├── security.py          # Bcrypt hashing, JWT auth, RBAC dependencies
│   │   ├── seed.py              # Idempotent dev seed (13 depts, 14 doctors, admin, patient)
│   │   ├── services/            # booking, notifications, audit, payments, uploads
│   │   └── routers/             # auth, public, patients, appointments, doctors, admin
│   ├── tests/
│   │   └── test_all_scenarios.py # Automated verification for all 13 required scenarios
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx, about/, departments/, doctors/, contact/
│   │   │   ├── auth/            # register, login, doctor-login, admin-login
│   │   │   ├── patient/         # dashboard, profile, select-problem, specialists, book, confirmation/[id], appointments, records, prescriptions, notifications
│   │   │   ├── doctor/          # dashboard, profile, appointments, patients/[appointmentId], queue, consultations, prescriptions
│   │   │   └── admin/           # dashboard, patients, doctors, departments, appointments, queues, analytics, settings, audit-logs
│   │   ├── components/          # Navbar, Footer, PortalShell, AuthGuard, HospitalMap, etc.
│   │   └── lib/                 # api.ts, auth.tsx, types.ts
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── database/
│   └── schema.sql               # Full PostgreSQL 16 DDL
├── docker-compose.yml           # PostgreSQL 16 + FastAPI + Next.js
├── API_DOCS.md                  # REST API reference
└── README.md
```

---

## Demo Accounts (Development & Testing Only)

| Portal | Email | Password |
|--------|-------|----------|
| **Patient Portal** | `patient@mediconnect.demo` | `Patient@123` |
| **Doctor Portal (Cardiology)** | `arjun.mehta@mediconnect.demo` | `Doctor@123` |
| **Doctor Portal (Dermatology)** | `sneha.kulkarni@mediconnect.demo` | `Doctor@123` |
| **Administrator Portal** | `admin@mediconnect.demo` | `Admin@123` |

---

## Installation & Running in VS Code (Windows / macOS / Linux)

### 1. Start the FastAPI Backend

Open Terminal 1 in VS Code:

```powershell
cd mediconnect/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

- API runs at: `http://localhost:8000`
- Interactive API Docs (Swagger): `http://localhost:8000/docs`
- Note: By default, `.env.example` uses local SQLite (`mediconnect.db`) so it runs immediately with zero setup. To connect **PostgreSQL**, update `DATABASE_URL` in `backend/.env`:
  ```env
  DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/mediconnect
  ```
  and apply `database/schema.sql`:
  ```bash
  psql -U postgres -d mediconnect -f database/schema.sql
  ```

### 2. Start the Next.js Frontend

Open Terminal 2 in VS Code:

```powershell
cd mediconnect/frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

- Web app runs at: `http://localhost:3000`

### 3. Run the Automated 13-Scenario Test Suite

```powershell
cd mediconnect/backend
.\.venv\Scripts\pytest.exe tests/test_all_scenarios.py -v
```

---

## Running with Docker Compose (PostgreSQL 16 + FastAPI + Next.js)

```bash
docker compose up --build
```

Services:
- PostgreSQL 16 (`localhost:5432`) initialized automatically from `database/schema.sql`
- FastAPI Backend (`localhost:8000`)
- Next.js Frontend (`localhost:3000`)

---

## Production Deployment Checklist

1. Generate a strong random `SECRET_KEY` (`openssl rand -hex 32`).
2. Switch `DATABASE_URL` to a managed PostgreSQL instance (e.g., Neon, Supabase, AWS RDS, or Railway Postgres).
3. Configure HTTPS/TLS termination (Vercel/Netlify for frontend, Render/Railway/Fly.io/EC2 + Nginx for FastAPI backend).
4. Set `secure=True` on the auth cookie in `backend/app/routers/auth.py` and restrict `CORS_ORIGINS` to your production domain.
5. Add real `SMTP_*`, `RAZORPAY_*`, and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` secrets via your hosting provider's environment variables.
6. Replace sample/demo seed accounts before going live.
7. Upgrade `next` to the latest patched 15.x release (`npm install next@latest react@latest react-dom@latest`) before public deployment.
