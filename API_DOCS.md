# MediConnect REST API Documentation

Interactive Swagger/OpenAPI docs are automatically served by FastAPI at:
- **Swagger UI:** `http://localhost:8000/docs`
- **ReDoc:** `http://localhost:8000/redoc`

All protected endpoints accept either:
- `Authorization: Bearer <JWT>` header, **or**
- HttpOnly cookie `mediconnect_token` (set automatically on login/registration).

---

## 1. Health

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/` | Public | Service metadata |
| `GET` | `/api/health` | Public | Health & active database engine |

---

## 2. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/register/patient` | Public | Register a new patient, auto-generate `PAT2026xxxx`, send verification code |
| `POST` | `/api/auth/register/doctor` | Public | Submit doctor registration (remains pending until Admin approves) |
| `POST` | `/api/auth/login/patient` | Public | Patient-only login (rejects doctor/admin accounts) |
| `POST` | `/api/auth/login/doctor` | Public | Verified doctor-only login (rejects unapproved/other roles) |
| `POST` | `/api/auth/login/admin` | Public | Hospital administrator-only login |
| `POST` | `/api/auth/verify` | Public | Verify account with 6-digit code |
| `POST` | `/api/auth/forgot-password` | Public | Issue password reset code |
| `POST` | `/api/auth/reset-password` | Public | Reset password with valid reset code |
| `POST` | `/api/auth/logout` | Any | Clear auth cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile summary |

---

## 3. Public Discovery (`/api/public`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/public/hospital-info` | Hospital details, address, coords, counts, disclaimer |
| `GET` | `/api/public/departments` | List all active medical departments (13 core specialties) with doctor counts |
| `GET` | `/api/public/doctors` | Filter verified doctors (`department_id`, `department_slug`, `search`, `availability_status`, `min_experience`, `max_fee`, `sort_by`) |
| `GET` | `/api/public/doctors/{doctor_id}` | Doctor profile, weekly schedule, and patient reviews |
| `GET` | `/api/public/doctors/{doctor_id}/available-dates` | Upcoming dates (`days_ahead=14`) with open slot counts |
| `GET` | `/api/public/doctors/{doctor_id}/slots?date=YYYY-MM-DD` | Slot list marking `is_available`, `is_booked`, `is_past` |
| `POST` | `/api/public/contact` | Submit Contact Us message to database |

---

## 4. Patient Portal (`/api/patient`) — Role: `patient`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/patient/dashboard` | Patient summary, KPIs, upcoming & previous appointments |
| `GET` | `/api/patient/profile` | Get own profile |
| `PUT` | `/api/patient/profile` | Update own profile |
| `GET` | `/api/patient/appointments` | List strictly own appointments |
| `GET` | `/api/patient/records` | List strictly own medical records |
| `POST` | `/api/patient/records` | Multipart upload of medical report / prior prescription |
| `GET` | `/api/patient/records/{record_id}/download` | Download strictly own medical record (403 for other patients) |
| `GET` | `/api/patient/prescriptions` | List strictly own digital prescriptions |
| `GET` | `/api/patient/prescriptions/{prescription_id}/download` | Download prescription attachment (403 for other patients) |
| `POST` | `/api/patient/feedback` | Rate a completed consultation (1–5 stars + comment) |
| `GET` | `/api/patient/notifications` | List in-app notifications |
| `POST` | `/api/patient/notifications/{notif_id}/read` | Mark single notification read |
| `POST` | `/api/patient/notifications/read-all` | Mark all notifications read |

---

## 5. Appointments & Payments (`/api/appointments`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/appointments` | `patient` | Book slot, enforce department-doctor match, prevent double-booking (`409`), generate `MED2026xxxx` + token + queue wait estimate + targeted notifications |
| `GET` | `/api/appointments/{appointment_id}` | Owner / Assigned Doctor / Admin | View confirmation slip & live queue snapshot (403 otherwise) |
| `POST` | `/api/appointments/{appointment_id}/cancel` | Owner / Assigned Doctor / Admin | Cancel appointment, free slot, recalculate doctor queue |
| `POST` | `/api/appointments/{appointment_id}/reschedule` | Owner / Admin | Reschedule to new open slot, issue updated token |
| `POST` | `/api/appointments/payments/create-order` | `patient` | Create Razorpay order (supports safe sandbox demo mode if keys blank) |
| `POST` | `/api/appointments/payments/verify` | `patient` | Verify Razorpay signature and mark payment `Paid` |

---

## 6. Doctor Portal (`/api/doctor`) — Role: `doctor` (approved)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/doctor/dashboard` | Doctor KPIs, today's/upcoming/completed/cancelled appointments |
| `GET` | `/api/doctor/profile` | Doctor self profile + weekly availability |
| `PUT` | `/api/doctor/profile` | Update doctor profile and availability status |
| `PUT` | `/api/doctor/availability` | Replace weekly consultation schedule windows |
| `GET` | `/api/doctor/appointments` | Strictly own assigned appointments (`date`, `status` filters) |
| `GET` | `/api/doctor/queue?date=YYYY-MM-DD` | Live patient queue for this doctor |
| `GET` | `/api/doctor/appointments/{appointment_id}` | Strictly scoped patient details, symptoms, uploaded records, prior visits (403 if unassigned) |
| `GET` | `/api/doctor/records/{record_id}/download` | Download record ONLY for patients assigned to this doctor |
| `PATCH` | `/api/doctor/appointments/{appointment_id}/consultation` | Update status (`Arrived`, `In Consultation`, `Completed`, etc.), clinical notes, follow-up date |
| `POST` | `/api/doctor/prescriptions` | Issue structured digital prescription + notify patient |
| `POST` | `/api/doctor/prescriptions/{prescription_id}/upload` | Attach signed PDF/image prescription |
| `GET` | `/api/doctor/prescriptions` | List prescriptions issued by this doctor |
| `GET` | `/api/doctor/notifications` | Doctor notifications |

---

## 7. Hospital Administrator Portal (`/api/admin`) — Role: `admin`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/admin/dashboard` | Hospital KPIs, department breakdown, 7-day trend, availability counts |
| `GET` | `/api/admin/patients` | List & search registered patients |
| `PATCH` | `/api/admin/patients/{patient_id}/status` | Activate/deactivate patient account |
| `GET` | `/api/admin/doctors` | List all doctors (approved & pending) |
| `POST` | `/api/admin/doctors` | Add & approve a new specialist doctor with default schedule |
| `PUT` | `/api/admin/doctors/{doctor_id}` | Approve, edit department/fee/status, or activate/deactivate doctor |
| `GET` | `/api/admin/departments` | List all departments |
| `POST` | `/api/admin/departments` | Create medical department |
| `PUT` | `/api/admin/departments/{dept_id}` | Update medical department |
| `GET` | `/api/admin/appointments` | List all appointments (`department_id`, `doctor_id`, `date`, `status`) |
| `GET` | `/api/admin/queues?date=YYYY-MM-DD` | Monitor live queues across all doctors |
| `GET` | `/api/admin/audit-logs` | Read security & access audit trail |
| `GET` | `/api/admin/database-status` | Read-only database health & row counts |
| `GET` | `/api/admin/settings` | Read system settings |
| `PUT` | `/api/admin/settings` | Update system settings |
| `GET` | `/api/admin/contact-messages` | List public contact submissions |
| `GET` | `/api/admin/notifications` | Admin notifications |
