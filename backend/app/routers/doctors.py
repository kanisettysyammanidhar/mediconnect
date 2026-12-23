from __future__ import annotations

import json
from datetime import date, datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    Appointment,
    AppointmentQueue,
    Doctor,
    DoctorAvailability,
    MedicalRecord,
    Notification,
    Prescription,
)
from ..schemas import (
    AvailabilityWindowIn,
    ConsultationUpdateRequest,
    DoctorProfileUpdate,
    PrescriptionCreateRequest,
)
from ..security import get_client_ip, get_current_doctor, sanitize_text
from ..services.audit import log_audit
from ..services.booking import recalculate_doctor_queue_waits, serialize_appointment
from ..services.notifications import notify_user
from ..services.uploads import resolve_stored_file, save_upload

router = APIRouter(prefix="/api/doctor", tags=["Doctor Portal"])

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _serialize_doctor_self(doc: Doctor) -> dict:
    return {
        "id": doc.id,
        "doctor_code": doc.doctor_code,
        "user_id": doc.user_id,
        "full_name": doc.user.full_name,
        "email": doc.user.email,
        "mobile": doc.user.mobile,
        "department_id": doc.department_id,
        "department_name": doc.department.name if doc.department else "",
        "qualification": doc.qualification,
        "experience_years": doc.experience_years,
        "consultation_fee": float(doc.consultation_fee),
        "avg_consultation_minutes": doc.avg_consultation_minutes,
        "hospital_name": doc.hospital_name,
        "hospital_location": doc.hospital_location,
        "bio": doc.bio,
        "photo_url": doc.photo_url,
        "license_number": doc.license_number,
        "availability_status": doc.availability_status,
        "is_approved": doc.is_approved,
        "rating_avg": float(doc.rating_avg or 0),
        "rating_count": doc.rating_count or 0,
        "availabilities": [
            {
                "id": a.id,
                "day_of_week": a.day_of_week,
                "day_name": DAY_NAMES[a.day_of_week],
                "start_time": a.start_time,
                "end_time": a.end_time,
                "slot_duration_mins": a.slot_duration_mins,
                "max_patients": a.max_patients,
                "is_active": a.is_active,
            }
            for a in sorted(doc.availabilities, key=lambda x: (x.day_of_week, x.start_time))
        ],
    }


@router.get("/dashboard")
def doctor_dashboard(
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    today = date.today()
    appts = (
        db.query(Appointment)
        .filter(Appointment.doctor_id == doctor.id)
        .order_by(Appointment.appointment_date.asc(), Appointment.time_slot.asc())
        .all()
    )
    today_list = [serialize_appointment(db, a, include_patient_details=True) for a in appts if a.appointment_date == today]
    upcoming_list = [
        serialize_appointment(db, a, include_patient_details=True)
        for a in appts
        if a.appointment_date > today and a.status not in ("Cancelled", "Completed")
    ]
    completed_list = [
        serialize_appointment(db, a, include_patient_details=True)
        for a in appts
        if a.status == "Completed"
    ]
    cancelled_list = [
        serialize_appointment(db, a, include_patient_details=True)
        for a in appts
        if a.status == "Cancelled"
    ]

    unread = (
        db.query(Notification)
        .filter(Notification.user_id == doctor.user_id, Notification.is_read.is_(False))
        .count()
    )

    return {
        "profile": _serialize_doctor_self(doctor),
        "stats": {
            "today_total": len(today_list),
            "upcoming_total": len(upcoming_list),
            "completed_total": len(completed_list),
            "cancelled_total": len(cancelled_list),
            "in_queue_today": sum(
                1 for a in today_list if a["status"] in ("Confirmed", "Rescheduled", "Arrived", "In Consultation")
            ),
            "unread_notifications": unread,
        },
        "today_appointments": today_list,
        "upcoming_appointments": upcoming_list[:15],
        "completed_appointments": completed_list[-10:][::-1],
        "cancelled_appointments": cancelled_list[-10:][::-1],
    }


@router.get("/profile")
def get_doctor_profile(doctor: Doctor = Depends(get_current_doctor)):
    return _serialize_doctor_self(doctor)


@router.put("/profile")
def update_doctor_profile(
    payload: DoctorProfileUpdate,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        doctor.user.full_name = sanitize_text(payload.full_name) or doctor.user.full_name
    if payload.mobile is not None:
        doctor.user.mobile = payload.mobile.strip()
    if payload.qualification is not None:
        doctor.qualification = sanitize_text(payload.qualification) or doctor.qualification
    if payload.experience_years is not None:
        doctor.experience_years = payload.experience_years
    if payload.consultation_fee is not None:
        doctor.consultation_fee = payload.consultation_fee
    if payload.avg_consultation_minutes is not None:
        doctor.avg_consultation_minutes = payload.avg_consultation_minutes
    if payload.hospital_location is not None:
        doctor.hospital_location = sanitize_text(payload.hospital_location) or doctor.hospital_location
    if payload.bio is not None:
        doctor.bio = sanitize_text(payload.bio)
    if payload.availability_status is not None:
        doctor.availability_status = payload.availability_status
    db.commit()
    return _serialize_doctor_self(doctor)


@router.put("/availability")
def replace_availability(
    windows: List[AvailabilityWindowIn],
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    db.query(DoctorAvailability).filter(DoctorAvailability.doctor_id == doctor.id).delete()
    for w in windows:
        db.add(
            DoctorAvailability(
                doctor_id=doctor.id,
                day_of_week=w.day_of_week,
                start_time=w.start_time,
                end_time=w.end_time,
                slot_duration_mins=w.slot_duration_mins,
                max_patients=w.max_patients,
                is_active=w.is_active,
            )
        )
    db.commit()
    db.refresh(doctor)
    return _serialize_doctor_self(doctor)


@router.get("/appointments")
def doctor_appointments(
    target_date: Optional[date] = Query(None, alias="date"),
    status_filter: Optional[str] = Query(None, alias="status"),
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    # Strictly scoped to THIS doctor ONLY
    q = db.query(Appointment).filter(Appointment.doctor_id == doctor.id)
    if target_date:
        q = q.filter(Appointment.appointment_date == target_date)
    if status_filter:
        q = q.filter(Appointment.status == status_filter)
    appts = q.order_by(Appointment.appointment_date.desc(), Appointment.time_slot.asc()).all()
    return [serialize_appointment(db, a, include_patient_details=True) for a in appts]


@router.get("/queue")
def doctor_queue(
    target_date: Optional[date] = Query(None, alias="date"),
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    qdate = target_date or date.today()
    entries = (
        db.query(AppointmentQueue)
        .filter(AppointmentQueue.doctor_id == doctor.id, AppointmentQueue.queue_date == qdate)
        .order_by(AppointmentQueue.token_number.asc())
        .all()
    )
    items = []
    for e in entries:
        a = e.appointment
        items.append(
            {
                "queue_id": e.id,
                "appointment_id": a.id,
                "registration_number": a.registration_number,
                "token_number": e.token_number,
                "queue_status": e.queue_status,
                "estimated_wait_mins": e.estimated_wait_mins,
                "time_slot": a.time_slot,
                "appointment_status": a.status,
                "patient_name": a.patient.user.full_name,
                "patient_code": a.patient.patient_code,
                "symptom_description": a.symptom_description,
                "arrived_at": e.arrived_at.isoformat() if e.arrived_at else None,
                "called_at": e.called_at.isoformat() if e.called_at else None,
                "completed_at": e.completed_at.isoformat() if e.completed_at else None,
            }
        )
    return {"date": qdate.isoformat(), "doctor_id": doctor.id, "queue": items}


@router.get("/appointments/{appointment_id}")
def doctor_appointment_detail(
    appointment_id: int,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, appointment_id)
    if not appt or appt.doctor_id != doctor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. This patient appointment is not assigned to you.",
        )

    # Only records belonging to this patient that are linked to this appointment or uploaded by the patient
    records = (
        db.query(MedicalRecord)
        .filter(MedicalRecord.patient_id == appt.patient_id)
        .order_by(MedicalRecord.uploaded_at.desc())
        .all()
    )
    prescriptions = (
        db.query(Prescription)
        .filter(Prescription.appointment_id == appt.id)
        .order_by(Prescription.created_at.desc())
        .all()
    )
    patient_history = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == appt.patient_id,
            Appointment.doctor_id == doctor.id,
            Appointment.id != appt.id,
        )
        .order_by(Appointment.appointment_date.desc())
        .limit(10)
        .all()
    )

    log_audit(
        db,
        action="DOCTOR_VIEWED_PATIENT_RECORD",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=doctor.user_id,
        user_role="doctor",
        details=f"Viewed patient {appt.patient.patient_code} for {appt.registration_number}",
        ip_address=get_client_ip(request),
    )

    data = serialize_appointment(db, appt, include_patient_details=True)
    data["medical_records"] = [
        {
            "id": r.id,
            "title": r.title,
            "record_type": r.record_type,
            "file_name": r.file_name,
            "mime_type": r.mime_type,
            "file_size": r.file_size,
            "description": r.description,
            "uploaded_at": r.uploaded_at.isoformat(),
        }
        for r in records
    ]
    data["prescriptions"] = [
        {
            "id": p.id,
            "diagnosis": p.diagnosis,
            "medications": json.loads(p.medications_json or "[]"),
            "advice": p.advice,
            "follow_up_date": p.follow_up_date.isoformat() if p.follow_up_date else None,
            "file_name": p.file_name,
            "has_file": bool(p.stored_path),
            "created_at": p.created_at.isoformat(),
        }
        for p in prescriptions
    ]
    data["prior_visits_with_doctor"] = [
        {
            "id": h.id,
            "registration_number": h.registration_number,
            "appointment_date": h.appointment_date.isoformat(),
            "status": h.status,
            "consultation_notes": h.consultation_notes,
        }
        for h in patient_history
    ]
    return data


@router.get("/records/{record_id}/download")
def doctor_download_patient_record(
    record_id: int,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    record = db.get(MedicalRecord, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found.")

    # Doctor may ONLY download records of patients who have an appointment with THIS doctor
    has_rel = (
        db.query(Appointment)
        .filter(Appointment.patient_id == record.patient_id, Appointment.doctor_id == doctor.id)
        .first()
    )
    if not has_rel:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You are not assigned to this patient.",
        )

    path = resolve_stored_file(record.stored_path)
    log_audit(
        db,
        action="DOCTOR_DOWNLOADED_RECORD",
        entity_type="medical_record",
        entity_id=record.id,
        user_id=doctor.user_id,
        user_role="doctor",
        ip_address=get_client_ip(request),
    )
    return FileResponse(path, filename=record.file_name, media_type=record.mime_type)


@router.patch("/appointments/{appointment_id}/consultation")
def update_consultation(
    appointment_id: int,
    payload: ConsultationUpdateRequest,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, appointment_id)
    if not appt or appt.doctor_id != doctor.id:
        raise HTTPException(status_code=403, detail="Access denied. Not your appointment.")

    now = datetime.now(timezone.utc)
    old_status = appt.status
    if payload.status is not None:
        appt.status = payload.status
        if appt.queue_entry:
            if payload.status == "Arrived":
                appt.queue_entry.queue_status = "Arrived"
                appt.queue_entry.arrived_at = appt.queue_entry.arrived_at or now
            elif payload.status == "In Consultation":
                appt.queue_entry.queue_status = "In Consultation"
                appt.queue_entry.called_at = appt.queue_entry.called_at or now
            elif payload.status == "Completed":
                appt.queue_entry.queue_status = "Completed"
                appt.queue_entry.completed_at = now
            elif payload.status == "Cancelled":
                appt.queue_entry.queue_status = "Cancelled"
            elif payload.status == "No Show":
                appt.queue_entry.queue_status = "Skipped"
            recalculate_doctor_queue_waits(db, doctor.id, appt.appointment_date)

    if payload.consultation_notes is not None:
        appt.consultation_notes = sanitize_text(payload.consultation_notes)
    if payload.follow_up_date is not None:
        appt.follow_up_date = payload.follow_up_date
    if payload.follow_up_notes is not None:
        appt.follow_up_notes = sanitize_text(payload.follow_up_notes)

    if payload.status and payload.status != old_status:
        if payload.status == "Arrived":
            notify_user(
                db,
                doctor.user_id,
                title="Patient Arrived",
                message=f"{appt.patient.user.full_name} ({appt.registration_number}) has arrived for consultation.",
                notification_type="patient_arrived",
                related_entity="appointment",
                related_entity_id=appt.id,
                send_email=False,
            )
        notify_user(
            db,
            appt.patient.user_id,
            title=f"Appointment Status: {payload.status}",
            message=f"Your appointment {appt.registration_number} with {doctor.user.full_name} is now '{payload.status}'.",
            notification_type="status_update",
            related_entity="appointment",
            related_entity_id=appt.id,
        )

    db.commit()
    log_audit(
        db,
        action="CONSULTATION_UPDATED",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=doctor.user_id,
        user_role="doctor",
        details=f"status={appt.status}",
        ip_address=get_client_ip(request),
    )
    return serialize_appointment(db, appt, include_patient_details=True)


@router.post("/prescriptions", status_code=status.HTTP_201_CREATED)
def create_prescription(
    payload: PrescriptionCreateRequest,
    request: Request,
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, payload.appointment_id)
    if not appt or appt.doctor_id != doctor.id:
        raise HTTPException(status_code=403, detail="Access denied. Not your appointment.")

    meds = [m.model_dump() for m in payload.medications]
    rx = Prescription(
        appointment_id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=doctor.id,
        diagnosis=sanitize_text(payload.diagnosis),
        medications_json=json.dumps(meds),
        advice=sanitize_text(payload.advice),
        follow_up_date=payload.follow_up_date,
    )
    db.add(rx)
    if payload.follow_up_date:
        appt.follow_up_date = payload.follow_up_date
    db.flush()

    notify_user(
        db,
        appt.patient.user_id,
        title="New Prescription Available",
        message=f"{doctor.user.full_name} has uploaded a digital prescription for appointment {appt.registration_number}.",
        notification_type="prescription_ready",
        related_entity="prescription",
        related_entity_id=rx.id,
    )
    db.commit()

    log_audit(
        db,
        action="PRESCRIPTION_CREATED",
        entity_type="prescription",
        entity_id=rx.id,
        user_id=doctor.user_id,
        user_role="doctor",
        details=f"Appointment {appt.registration_number}",
        ip_address=get_client_ip(request),
    )

    return {
        "id": rx.id,
        "appointment_id": rx.appointment_id,
        "patient_id": rx.patient_id,
        "diagnosis": rx.diagnosis,
        "medications": meds,
        "advice": rx.advice,
        "follow_up_date": rx.follow_up_date.isoformat() if rx.follow_up_date else None,
        "created_at": rx.created_at.isoformat(),
    }


@router.post("/prescriptions/{prescription_id}/upload")
async def upload_prescription_file(
    prescription_id: int,
    file: UploadFile = File(...),
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    rx = db.get(Prescription, prescription_id)
    if not rx or rx.doctor_id != doctor.id:
        raise HTTPException(status_code=403, detail="Access denied.")
    safe_name, rel_path, _mime, _size = await save_upload(file, subdir="prescriptions")
    rx.file_name = safe_name
    rx.stored_path = rel_path
    db.commit()
    return {"id": rx.id, "file_name": safe_name, "message": "Prescription document attached."}


@router.get("/prescriptions")
def list_doctor_prescriptions(
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Prescription)
        .filter(Prescription.doctor_id == doctor.id)
        .order_by(Prescription.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "appointment_id": p.appointment_id,
            "registration_number": p.appointment.registration_number if p.appointment else None,
            "patient_name": p.patient.user.full_name if p.patient and p.patient.user else None,
            "patient_code": p.patient.patient_code if p.patient else None,
            "diagnosis": p.diagnosis,
            "medications": json.loads(p.medications_json or "[]"),
            "advice": p.advice,
            "follow_up_date": p.follow_up_date.isoformat() if p.follow_up_date else None,
            "file_name": p.file_name,
            "has_file": bool(p.stored_path),
            "created_at": p.created_at.isoformat(),
        }
        for p in rows
    ]


@router.get("/notifications")
def doctor_notifications(
    doctor: Doctor = Depends(get_current_doctor),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == doctor.user_id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "notification_type": n.notification_type,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]
