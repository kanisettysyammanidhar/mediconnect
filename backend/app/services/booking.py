from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Dict, List, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import (
    Appointment,
    AppointmentQueue,
    Doctor,
    DoctorAvailability,
    Patient,
)
from ..security import generate_code


def _time_to_mins(hhmm: str) -> int:
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def _mins_to_time(total: int) -> str:
    total = max(0, total % (24 * 60))
    return f"{total // 60:02d}:{total % 60:02d}"


def next_patient_code(db: Session) -> str:
    max_id = db.query(func.coalesce(func.max(Patient.id), 0)).scalar() or 0
    return generate_code("PAT", int(max_id) + 1)


def next_doctor_code(db: Session) -> str:
    max_id = db.query(func.coalesce(func.max(Doctor.id), 0)).scalar() or 0
    return generate_code("DOC", int(max_id) + 1)


def next_registration_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"MED{year}"
    existing = (
        db.query(Appointment.registration_number)
        .filter(Appointment.registration_number.like(f"{prefix}%"))
        .all()
    )
    max_seq = 0
    for (reg,) in existing:
        tail = reg[len(prefix):]
        if tail.isdigit():
            max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:04d}"


def next_token_number(db: Session, doctor_id: int, queue_date: date) -> int:
    max_token = (
        db.query(func.coalesce(func.max(AppointmentQueue.token_number), 0))
        .filter(AppointmentQueue.doctor_id == doctor_id, AppointmentQueue.queue_date == queue_date)
        .scalar()
        or 0
    )
    return int(max_token) + 1


def generate_slots_for_date(db: Session, doctor_id: int, target_date: date) -> List[Dict]:
    """
    Returns available and booked consultation slots for a doctor on target_date
    based on Doctor_Availability rules and active Appointments.
    """
    weekday = target_date.weekday()  # 0=Mon .. 6=Sun
    windows = (
        db.query(DoctorAvailability)
        .filter(
            DoctorAvailability.doctor_id == doctor_id,
            DoctorAvailability.day_of_week == weekday,
            DoctorAvailability.is_active.is_(True),
        )
        .order_by(DoctorAvailability.start_time.asc())
        .all()
    )

    if not windows:
        return []

    booked_rows = (
        db.query(Appointment.time_slot)
        .filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status != "Cancelled",
        )
        .all()
    )
    booked_slots = {r[0] for r in booked_rows}

    now_local = datetime.now()
    is_today = target_date == date.today()
    now_mins = now_local.hour * 60 + now_local.minute

    slots: List[Dict] = []
    seen = set()
    for w in windows:
        start = _time_to_mins(w.start_time)
        end = _time_to_mins(w.end_time)
        step = max(5, w.slot_duration_mins)
        cur = start
        created_in_window = 0
        while cur + step <= end and created_in_window < w.max_patients:
            hhmm = _mins_to_time(cur)
            if hhmm not in seen:
                seen.add(hhmm)
                is_past = is_today and cur <= now_mins
                is_booked = hhmm in booked_slots
                slots.append(
                    {
                        "time_slot": hhmm,
                        "is_booked": is_booked,
                        "is_past": is_past,
                        "is_available": (not is_booked) and (not is_past),
                    }
                )
                created_in_window += 1
            cur += step
    return slots


def compute_queue_snapshot(db: Session, appointment: Appointment) -> Dict:
    """
    Calculates digital queue/token stats for an appointment:
    - token_number
    - current_token
    - patients_ahead
    - estimated_wait_mins
    - estimated_reporting_time
    - estimated_consultation_time
    """
    entry: Optional[AppointmentQueue] = appointment.queue_entry
    doctor: Optional[Doctor] = appointment.doctor
    avg_mins = doctor.avg_consultation_minutes if doctor else 10

    if not entry:
        return {
            "token_number": None,
            "current_token": None,
            "patients_ahead": 0,
            "estimated_wait_mins": 0,
            "queue_status": None,
            "avg_consultation_minutes": avg_mins,
            "disclaimer": "Waiting times are estimates based on average consultation duration and may change.",
        }

    entries = (
        db.query(AppointmentQueue)
        .filter(
            AppointmentQueue.doctor_id == entry.doctor_id,
            AppointmentQueue.queue_date == entry.queue_date,
            AppointmentQueue.queue_status != "Cancelled",
        )
        .order_by(AppointmentQueue.token_number.asc())
        .all()
    )

    in_consult = [e for e in entries if e.queue_status == "In Consultation"]
    completed = [e for e in entries if e.queue_status == "Completed"]
    if in_consult:
        current_token = in_consult[0].token_number
    elif completed:
        current_token = completed[-1].token_number
    else:
        waiting = [e for e in entries if e.queue_status in ("Waiting", "Arrived")]
        current_token = waiting[0].token_number if waiting else entry.token_number

    patients_ahead = 0
    if entry.queue_status in ("Waiting", "Arrived"):
        patients_ahead = sum(
            1
            for e in entries
            if e.token_number < entry.token_number
            and e.queue_status in ("Waiting", "Arrived", "In Consultation")
        )
    estimated_wait_mins = patients_ahead * avg_mins

    return {
        "token_number": entry.token_number,
        "current_token": current_token,
        "patients_ahead": patients_ahead,
        "estimated_wait_mins": estimated_wait_mins,
        "queue_status": entry.queue_status,
        "avg_consultation_minutes": avg_mins,
        "arrived_at": entry.arrived_at.isoformat() if entry.arrived_at else None,
        "called_at": entry.called_at.isoformat() if entry.called_at else None,
        "completed_at": entry.completed_at.isoformat() if entry.completed_at else None,
        "disclaimer": "Waiting times are estimates based on average consultation duration and may change.",
    }


def calculate_times_for_slot(time_slot: str, patients_ahead: int, avg_mins: int) -> tuple[str, str]:
    base = _time_to_mins(time_slot)
    reporting = max(0, base - 15)
    est_consult = base
    return _mins_to_time(reporting), _mins_to_time(est_consult)


def recalculate_doctor_queue_waits(db: Session, doctor_id: int, queue_date: date) -> None:
    doctor = db.get(Doctor, doctor_id)
    avg_mins = doctor.avg_consultation_minutes if doctor else 10
    entries = (
        db.query(AppointmentQueue)
        .filter(
            AppointmentQueue.doctor_id == doctor_id,
            AppointmentQueue.queue_date == queue_date,
        )
        .order_by(AppointmentQueue.token_number.asc())
        .all()
    )
    active_ahead = 0
    for e in entries:
        if e.queue_status in ("Completed", "Cancelled", "Skipped"):
            e.estimated_wait_mins = 0
        elif e.queue_status == "In Consultation":
            e.estimated_wait_mins = 0
            active_ahead += 1
        else:
            e.estimated_wait_mins = active_ahead * avg_mins
            active_ahead += 1
    db.flush()


def serialize_appointment(db: Session, appt: Appointment, include_patient_details: bool = False) -> Dict:
    queue = compute_queue_snapshot(db, appt)
    latest_payment = appt.payments[-1] if appt.payments else None
    data = {
        "id": appt.id,
        "registration_number": appt.registration_number,
        "patient_id": appt.patient_id,
        "patient_code": appt.patient.patient_code if appt.patient else None,
        "patient_name": appt.patient.user.full_name if appt.patient and appt.patient.user else None,
        "doctor_id": appt.doctor_id,
        "doctor_code": appt.doctor.doctor_code if appt.doctor else None,
        "doctor_name": appt.doctor.user.full_name if appt.doctor and appt.doctor.user else None,
        "doctor_qualification": appt.doctor.qualification if appt.doctor else None,
        "doctor_photo_url": appt.doctor.photo_url if appt.doctor else None,
        "consultation_fee": float(appt.doctor.consultation_fee) if appt.doctor else 0.0,
        "hospital_name": appt.hospital_name or (appt.doctor.hospital_name if appt.doctor else None),
        "hospital_location": appt.doctor.hospital_location if appt.doctor else None,
        "department_id": appt.department_id,
        "department_name": appt.department.name if appt.department else None,
        "symptom_description": appt.symptom_description,
        "appointment_date": appt.appointment_date.isoformat(),
        "time_slot": appt.time_slot,
        "estimated_reporting_time": appt.estimated_reporting_time,
        "estimated_consultation_time": appt.estimated_consultation_time,
        "status": appt.status,
        "consultation_notes": appt.consultation_notes,
        "follow_up_date": appt.follow_up_date.isoformat() if appt.follow_up_date else None,
        "follow_up_notes": appt.follow_up_notes,
        "cancellation_reason": appt.cancellation_reason,
        "parent_appointment_id": appt.parent_appointment_id,
        "booking_date": appt.booking_date.isoformat() if appt.booking_date else None,
        "queue": queue,
        "payment": (
            {
                "id": latest_payment.id,
                "amount": float(latest_payment.amount),
                "currency": latest_payment.currency,
                "provider": latest_payment.provider,
                "status": latest_payment.status,
                "provider_order_id": latest_payment.provider_order_id,
                "provider_payment_id": latest_payment.provider_payment_id,
                "paid_at": latest_payment.paid_at.isoformat() if latest_payment.paid_at else None,
            }
            if latest_payment
            else None
        ),
        "has_prescription": len(appt.prescriptions) > 0,
        "has_feedback": appt.feedback is not None,
        "feedback_rating": appt.feedback.rating if appt.feedback else None,
    }
    if include_patient_details and appt.patient and appt.patient.user:
        data["patient_details"] = {
            "patient_id": appt.patient.id,
            "patient_code": appt.patient.patient_code,
            "full_name": appt.patient.user.full_name,
            "email": appt.patient.user.email,
            "mobile": appt.patient.user.mobile,
            "date_of_birth": appt.patient.date_of_birth.isoformat(),
            "gender": appt.patient.gender,
            "blood_group": appt.patient.blood_group,
            "allergies": appt.patient.allergies,
            "emergency_contact": appt.patient.emergency_contact,
        }
    return data
