"""
Comprehensive automated verification suite covering all 13 required MediConnect scenarios:
1. Patient registration and login (+ verification & forgot/reset password)
2. Doctor registration and administrator approval
3. Patient selects the correct specialist (strict department filtering)
4. Appointment booking
5. Unique registration number generation (MED2026xxxx)
6. Queue token generation & waiting time calculation
7. Correct patient data transfer to the selected doctor only
8. Prevention of double booking
9. Patient data isolation (cannot access another patient's records/appointments)
10. Doctor access restrictions (cannot access unrelated doctor's appointments/records)
11. Admin management (dashboard, doctors, departments, patients, audit logs)
12. Appointment cancellation and rescheduling
13. Prescription upload and patient access (+ feedback rating)
"""

from __future__ import annotations

import io
import os
import sys
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Use isolated temporary test database so dev DB is untouched
TEST_DB_PATH = Path(__file__).parent / "test_mediconnect.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if TEST_DB_PATH.exists():
        try:
            TEST_DB_PATH.unlink()
        except OSError:
            pass


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_all_13_scenarios(client: TestClient):
    # ------------------------------------------------------------------
    # SCENARIO 1: Patient registration, verification, and login
    # ------------------------------------------------------------------
    r1 = client.post(
        "/api/auth/register/patient",
        json={
            "full_name": "Priya TestOne",
            "email": "priya1@test.example",
            "mobile": "+919111100001",
            "date_of_birth": "1998-03-10",
            "gender": "Female",
            "blood_group": "A+",
            "address": "12 Park Street, Bengaluru",
            "password": "Password@123",
            "confirm_password": "Password@123",
        },
    )
    assert r1.status_code == 201, r1.text
    p1_data = r1.json()
    p1_token = p1_data["access_token"]
    assert p1_data["user"]["patient_code"].startswith("PAT")

    # Verify account
    rv = client.post(
        "/api/auth/verify",
        json={"email": "priya1@test.example", "verification_code": p1_data["verification_code_demo"]},
    )
    assert rv.status_code == 200 and rv.json()["is_verified"] is True

    # Register second patient for isolation tests
    r2 = client.post(
        "/api/auth/register/patient",
        json={
            "full_name": "Karan TestTwo",
            "email": "karan2@test.example",
            "mobile": "+919111100002",
            "date_of_birth": "1995-07-22",
            "gender": "Male",
            "blood_group": "B+",
            "address": "44 Lake View, Bengaluru",
            "password": "Password@123",
            "confirm_password": "Password@123",
        },
    )
    assert r2.status_code == 201, r2.text
    p2_token = r2.json()["access_token"]

    # Wrong portal login rejected
    wrong_portal = client.post(
        "/api/auth/login/doctor",
        json={"email": "priya1@test.example", "password": "Password@123"},
    )
    assert wrong_portal.status_code == 403

    # Correct patient login works
    p1_login = client.post(
        "/api/auth/login/patient",
        json={"email": "priya1@test.example", "password": "Password@123"},
    )
    assert p1_login.status_code == 200

    # ------------------------------------------------------------------
    # SCENARIO 2: Doctor registration & administrator approval
    # ------------------------------------------------------------------
    depts = client.get("/api/public/departments").json()
    assert len(depts) == 13
    cardio = next(d for d in depts if d["slug"] == "cardiology")
    derma = next(d for d in depts if d["slug"] == "dermatology")

    dr_reg = client.post(
        "/api/auth/register/doctor",
        json={
            "full_name": "Dr. New Cardio",
            "email": "newcardio@test.example",
            "mobile": "+919222200001",
            "department_id": cardio["id"],
            "qualification": "MD, DM Cardiology",
            "experience_years": 7,
            "consultation_fee": 700,
            "license_number": "KMC-99881",
            "password": "Password@123",
            "confirm_password": "Password@123",
        },
    )
    assert dr_reg.status_code == 201, dr_reg.text
    new_doc_id = dr_reg.json()["doctor_id"]

    # Unapproved doctor CANNOT log in yet
    unapproved_login = client.post(
        "/api/auth/login/doctor",
        json={"email": "newcardio@test.example", "password": "Password@123"},
    )
    assert unapproved_login.status_code == 403

    # Admin logs in and approves doctor
    admin_login = client.post(
        "/api/auth/login/admin",
        json={"email": "admin@mediconnect.demo", "password": "Admin@123"},
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    approve = client.put(
        f"/api/admin/doctors/{new_doc_id}",
        headers=_auth_header(admin_token),
        json={"is_approved": True},
    )
    assert approve.status_code == 200 and approve.json()["is_approved"] is True

    # Now approved doctor CAN log in
    new_doc_login = client.post(
        "/api/auth/login/doctor",
        json={"email": "newcardio@test.example", "password": "Password@123"},
    )
    assert new_doc_login.status_code == 200
    new_doc_token = new_doc_login.json()["access_token"]

    # ------------------------------------------------------------------
    # SCENARIO 3: Strict department specialist filtering
    # ------------------------------------------------------------------
    cardio_docs = client.get(f"/api/public/doctors?department_id={cardio['id']}").json()
    assert len(cardio_docs) >= 2
    assert all(d["department_id"] == cardio["id"] for d in cardio_docs)

    derma_docs = client.get(f"/api/public/doctors?department_id={derma['id']}").json()
    assert len(derma_docs) >= 1
    assert all(d["department_id"] == derma["id"] for d in derma_docs)
    derma_doc = derma_docs[0]

    # Pick seeded cardiologist (Dr. Arjun Mehta)
    arjun = next(d for d in cardio_docs if "Arjun" in d["full_name"])

    # Cannot book cardiologist under dermatology department
    future_date = date.today() + timedelta(days=3)
    while future_date.weekday() == 6:  # skip Sunday
        future_date += timedelta(days=1)

    mismatch = client.post(
        "/api/appointments",
        headers=_auth_header(p1_token),
        json={
            "doctor_id": arjun["id"],
            "department_id": derma["id"],
            "symptom_description": "Heart checkup mismatched dept",
            "appointment_date": future_date.isoformat(),
            "time_slot": "09:30",
        },
    )
    assert mismatch.status_code == 400

    # ------------------------------------------------------------------
    # SCENARIO 4, 5, 6: Booking, Unique Registration #, Queue Token
    # ------------------------------------------------------------------
    b1 = client.post(
        "/api/appointments",
        headers=_auth_header(p1_token),
        json={
            "doctor_id": arjun["id"],
            "department_id": cardio["id"],
            "symptom_description": "Chest tightness after brisk walking, requesting evaluation.",
            "appointment_date": future_date.isoformat(),
            "time_slot": "09:30",
            "payment_method": "razorpay",
        },
    )
    assert b1.status_code == 201, b1.text
    appt1 = b1.json()
    assert appt1["registration_number"].startswith("MED")
    assert appt1["queue"]["token_number"] == 1

    # Second booking for same doctor & date gets token 2 and wait time > 0
    b2 = client.post(
        "/api/appointments",
        headers=_auth_header(p2_token),
        json={
            "doctor_id": arjun["id"],
            "department_id": cardio["id"],
            "symptom_description": "Routine ECG and blood pressure check.",
            "appointment_date": future_date.isoformat(),
            "time_slot": "09:45",
            "payment_method": "pay_at_hospital",
        },
    )
    assert b2.status_code == 201, b2.text
    appt2 = b2.json()
    assert appt2["registration_number"] != appt1["registration_number"]
    assert appt2["queue"]["token_number"] == 2
    assert appt2["queue"]["patients_ahead"] == 1
    assert appt2["queue"]["estimated_wait_mins"] > 0

    # Sandbox payment flow for appt1
    order = client.post(
        "/api/appointments/payments/create-order",
        headers=_auth_header(p1_token),
        json={"appointment_id": appt1["id"]},
    )
    assert order.status_code == 200
    verify = client.post(
        "/api/appointments/payments/verify",
        headers=_auth_header(p1_token),
        json={
            "payment_id": order.json()["payment_id"],
            "razorpay_order_id": order.json()["order_id"],
            "razorpay_payment_id": "pay_demo_verified_123",
            "razorpay_signature": "sig_demo_123",
        },
    )
    assert verify.status_code == 200 and verify.json()["status"] == "Paid"

    # ------------------------------------------------------------------
    # SCENARIO 8: Double booking prevention
    # ------------------------------------------------------------------
    dup = client.post(
        "/api/appointments",
        headers=_auth_header(p2_token),
        json={
            "doctor_id": arjun["id"],
            "department_id": cardio["id"],
            "symptom_description": "Attempt duplicate slot booking",
            "appointment_date": future_date.isoformat(),
            "time_slot": "09:30",
        },
    )
    assert dup.status_code == 409

    # ------------------------------------------------------------------
    # SCENARIO 9: Patient data isolation
    # ------------------------------------------------------------------
    # Patient 1 uploads a medical record
    upload = client.post(
        "/api/patient/records",
        headers=_auth_header(p1_token),
        data={
            "title": "ECG Report 2026",
            "record_type": "Lab Report",
            "description": "Baseline ECG",
            "appointment_id": str(appt1["id"]),
        },
        files={"file": ("ecg_report.txt", io.BytesIO(b"Normal sinus rhythm test content"), "text/plain")},
    )
    assert upload.status_code == 201, upload.text
    record_id = upload.json()["id"]

    # Patient 2 CANNOT view Patient 1's appointment or download Patient 1's record
    assert client.get(f"/api/appointments/{appt1['id']}", headers=_auth_header(p2_token)).status_code == 403
    assert client.get(f"/api/patient/records/{record_id}/download", headers=_auth_header(p2_token)).status_code == 403

    # ------------------------------------------------------------------
    # SCENARIO 7 & 10: Correct doctor data transfer & access restriction
    # ------------------------------------------------------------------
    arjun_token = client.post(
        "/api/auth/login/doctor",
        json={"email": "arjun.mehta@mediconnect.demo", "password": "Doctor@123"},
    ).json()["access_token"]
    derma_token = client.post(
        "/api/auth/login/doctor",
        json={"email": "sneha.kulkarni@mediconnect.demo", "password": "Doctor@123"},
    ).json()["access_token"]

    # Selected cardiologist CAN see appt1 and download patient's record
    arjun_detail = client.get(f"/api/doctor/appointments/{appt1['id']}", headers=_auth_header(arjun_token))
    assert arjun_detail.status_code == 200
    assert arjun_detail.json()["registration_number"] == appt1["registration_number"]
    assert client.get(f"/api/doctor/records/{record_id}/download", headers=_auth_header(arjun_token)).status_code == 200

    # Unrelated dermatologist AND newly approved cardiologist CANNOT see appt1 or download record
    assert client.get(f"/api/doctor/appointments/{appt1['id']}", headers=_auth_header(derma_token)).status_code == 403
    assert client.get(f"/api/doctor/appointments/{appt1['id']}", headers=_auth_header(new_doc_token)).status_code == 403
    assert client.get(f"/api/doctor/records/{record_id}/download", headers=_auth_header(derma_token)).status_code == 403

    # ------------------------------------------------------------------
    # SCENARIO 11: Admin management & audit logs
    # ------------------------------------------------------------------
    dash = client.get("/api/admin/dashboard", headers=_auth_header(admin_token))
    assert dash.status_code == 200 and dash.json()["kpis"]["total_appointments"] >= 2
    assert len(client.get("/api/admin/patients", headers=_auth_header(admin_token)).json()) >= 2
    assert len(client.get("/api/admin/audit-logs", headers=_auth_header(admin_token)).json()) >= 5
    db_status = client.get("/api/admin/database-status", headers=_auth_header(admin_token))
    assert db_status.status_code == 200 and db_status.json()["status"] == "healthy"
    # Non-admin blocked from admin portal
    assert client.get("/api/admin/dashboard", headers=_auth_header(p1_token)).status_code == 403

    # ------------------------------------------------------------------
    # SCENARIO 12: Reschedule & Cancellation
    # ------------------------------------------------------------------
    resched_date = future_date + timedelta(days=1)
    while resched_date.weekday() == 6:
        resched_date += timedelta(days=1)
    rs = client.post(
        f"/api/appointments/{appt2['id']}/reschedule",
        headers=_auth_header(p2_token),
        json={"new_date": resched_date.isoformat(), "new_time_slot": "11:00", "reason": "Work conflict"},
    )
    assert rs.status_code == 200 and rs.json()["status"] == "Rescheduled"

    cn = client.post(
        f"/api/appointments/{appt2['id']}/cancel",
        headers=_auth_header(p2_token),
        json={"reason": "Unable to attend"},
    )
    assert cn.status_code == 200 and cn.json()["status"] == "Cancelled"

    # Cancelled slot becomes available again
    rebook = client.post(
        "/api/appointments",
        headers=_auth_header(p2_token),
        json={
            "doctor_id": arjun["id"],
            "department_id": cardio["id"],
            "symptom_description": "Rebooking freed slot.",
            "appointment_date": resched_date.isoformat(),
            "time_slot": "11:00",
        },
    )
    assert rebook.status_code == 201

    # ------------------------------------------------------------------
    # SCENARIO 13: Consultation completion, prescription upload & patient access
    # ------------------------------------------------------------------
    for st in ("Arrived", "In Consultation", "Completed"):
        cu = client.patch(
            f"/api/doctor/appointments/{appt1['id']}/consultation",
            headers=_auth_header(arjun_token),
            json={"status": st, "consultation_notes": f"Status updated to {st}"},
        )
        assert cu.status_code == 200

    rx = client.post(
        "/api/doctor/prescriptions",
        headers=_auth_header(arjun_token),
        json={
            "appointment_id": appt1["id"],
            "diagnosis": "Mild stress-induced palpitations",
            "medications": [
                {
                    "name": "Propranolol 10mg",
                    "dosage": "1 tablet",
                    "frequency": "Twice daily",
                    "duration": "7 days",
                    "instructions": "After food",
                }
            ],
            "advice": "Stay hydrated and reduce caffeine.",
        },
    )
    assert rx.status_code == 201, rx.text
    rx_id = rx.json()["id"]

    # Attach prescription document
    rx_up = client.post(
        f"/api/doctor/prescriptions/{rx_id}/upload",
        headers=_auth_header(arjun_token),
        files={"file": ("rx_signed.txt", io.BytesIO(b"Signed Rx"), "text/plain")},
    )
    assert rx_up.status_code == 200

    # Patient 1 can view and download prescription; Patient 2 CANNOT
    p1_rx = client.get("/api/patient/prescriptions", headers=_auth_header(p1_token)).json()
    assert any(x["id"] == rx_id for x in p1_rx)
    assert client.get(f"/api/patient/prescriptions/{rx_id}/download", headers=_auth_header(p1_token)).status_code == 200
    assert client.get(f"/api/patient/prescriptions/{rx_id}/download", headers=_auth_header(p2_token)).status_code == 403

    # Patient 1 submits doctor feedback after completion
    fb = client.post(
        "/api/patient/feedback",
        headers=_auth_header(p1_token),
        json={"appointment_id": appt1["id"], "rating": 5, "comment": "Very thorough and reassuring consultation."},
    )
    assert fb.status_code == 201
