from __future__ import annotations

import json
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import (
    Appointment,
    Doctor,
    MedicalRecord,
    Notification,
    Patient,
    PatientFeedback,
    Prescription,
)
from ..schemas import FeedbackCreateRequest, PatientProfileUpdate
from ..security import get_client_ip, get_current_patient, sanitize_text
from ..services.audit import log_audit
from ..services.booking import serialize_appointment
from ..services.uploads import resolve_stored_file, save_upload

router = APIRouter(prefix="/api/patient", tags=["Patient Portal"])


def _serialize_patient_profile(patient: Patient) -> dict:
    u = patient.user
    return {
        "id": patient.id,
        "patient_code": patient.patient_code,
        "user_id": u.id,
        "full_name": u.full_name,
        "email": u.email,
        "mobile": u.mobile,
        "is_verified": u.is_verified,
        "date_of_birth": patient.date_of_birth.isoformat(),
        "gender": patient.gender,
        "blood_group": patient.blood_group,
        "address": patient.address,
        "emergency_contact": patient.emergency_contact,
        "allergies": patient.allergies,
        "created_at": patient.created_at.isoformat(),
    }


@router.get("/dashboard")
def patient_dashboard(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    today = date.today()
    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.time_slot.desc())
        .all()
    )
    upcoming = [
        serialize_appointment(db, a)
        for a in appts
        if a.appointment_date >= today and a.status not in ("Cancelled", "Completed")
    ]
    upcoming.sort(key=lambda x: (x["appointment_date"], x["time_slot"]))

    previous = [
        serialize_appointment(db, a)
        for a in appts
        if a.appointment_date < today or a.status in ("Cancelled", "Completed")
    ]

    records_count = db.query(func.count(MedicalRecord.id)).filter(MedicalRecord.patient_id == patient.id).scalar() or 0
    rx_count = db.query(func.count(Prescription.id)).filter(Prescription.patient_id == patient.id).scalar() or 0
    unread_count = (
        db.query(func.count(Notification.id))
        .filter(Notification.user_id == patient.user_id, Notification.is_read.is_(False))
        .scalar()
        or 0
    )

    return {
        "profile": _serialize_patient_profile(patient),
        "stats": {
            "total_appointments": len(appts),
            "upcoming_count": len(upcoming),
            "completed_count": sum(1 for a in appts if a.status == "Completed"),
            "cancelled_count": sum(1 for a in appts if a.status == "Cancelled"),
            "records_count": records_count,
            "prescriptions_count": rx_count,
            "unread_notifications": unread_count,
        },
        "upcoming_appointments": upcoming,
        "previous_appointments": previous[:10],
    }


@router.get("/profile")
def get_profile(patient: Patient = Depends(get_current_patient)):
    return _serialize_patient_profile(patient)


@router.put("/profile")
def update_profile(
    payload: PatientProfileUpdate,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    user = patient.user
    if payload.full_name is not None:
        clean_name = sanitize_text(payload.full_name) or user.full_name
        user.full_name = clean_name
        patient.full_name = clean_name
    if payload.mobile is not None:
        user.mobile = payload.mobile.strip()
    if payload.date_of_birth is not None:
        patient.date_of_birth = payload.date_of_birth
    if payload.gender is not None:
        patient.gender = payload.gender
    if payload.blood_group is not None:
        patient.blood_group = payload.blood_group
    if payload.address is not None:
        patient.address = sanitize_text(payload.address) or patient.address
    if payload.emergency_contact is not None:
        patient.emergency_contact = sanitize_text(payload.emergency_contact)
    if payload.allergies is not None:
        patient.allergies = sanitize_text(payload.allergies)

    db.commit()
    log_audit(
        db,
        action="PATIENT_PROFILE_UPDATED",
        entity_type="patient",
        entity_id=patient.id,
        user_id=user.id,
        user_role=user.role,
        ip_address=get_client_ip(request),
    )
    return _serialize_patient_profile(patient)


@router.get("/appointments")
def my_appointments(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    appts = (
        db.query(Appointment)
        .filter(Appointment.patient_id == patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.time_slot.desc())
        .all()
    )
    return [serialize_appointment(db, a) for a in appts]


@router.get("/records")
def list_my_records(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    records = (
        db.query(MedicalRecord)
        .filter(MedicalRecord.patient_id == patient.id)
        .order_by(MedicalRecord.uploaded_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "patient_id": r.patient_id,
            "appointment_id": r.appointment_id,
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


@router.post("/records", status_code=status.HTTP_201_CREATED)
async def upload_medical_record(
    request: Request,
    title: str = Form(...),
    record_type: str = Form("Lab Report"),
    description: Optional[str] = Form(None),
    appointment_id: Optional[int] = Form(None),
    file: UploadFile = File(...),
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    if appointment_id is not None:
        appt = db.get(Appointment, appointment_id)
        if not appt or appt.patient_id != patient.id:
            raise HTTPException(status_code=403, detail="Cannot attach record to another patient's appointment.")

    safe_name, rel_path, mime_type, size = await save_upload(file, subdir="records")
    record = MedicalRecord(
        patient_id=patient.id,
        appointment_id=appointment_id,
        uploaded_by_id=patient.user_id,
        title=sanitize_text(title) or title,
        record_type=sanitize_text(record_type) or "Lab Report",
        file_name=safe_name,
        stored_path=rel_path,
        mime_type=mime_type,
        file_size=size,
        description=sanitize_text(description),
    )
    db.add(record)
    db.commit()

    log_audit(
        db,
        action="MEDICAL_RECORD_UPLOADED",
        entity_type="medical_record",
        entity_id=record.id,
        user_id=patient.user_id,
        user_role="patient",
        details=f"Uploaded {safe_name}",
        ip_address=get_client_ip(request),
    )

    return {
        "id": record.id,
        "title": record.title,
        "record_type": record.record_type,
        "file_name": record.file_name,
        "file_size": record.file_size,
        "uploaded_at": record.uploaded_at.isoformat(),
        "message": "Medical record uploaded securely.",
    }


@router.get("/records/{record_id}/download")
def download_my_record(
    record_id: int,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    record = db.get(MedicalRecord, record_id)
    if not record or record.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="You are not authorized to access this medical record.")
    path = resolve_stored_file(record.stored_path)
    log_audit(
        db,
        action="MEDICAL_RECORD_DOWNLOADED",
        entity_type="medical_record",
        entity_id=record.id,
        user_id=patient.user_id,
        user_role="patient",
        ip_address=get_client_ip(request),
    )
    return FileResponse(path, filename=record.file_name, media_type=record.mime_type)


@router.get("/prescriptions")
def list_my_prescriptions(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient.id)
        .order_by(Prescription.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "appointment_id": p.appointment_id,
            "registration_number": p.appointment.registration_number if p.appointment else None,
            "doctor_id": p.doctor_id,
            "doctor_name": p.doctor.user.full_name if p.doctor and p.doctor.user else None,
            "department_name": p.doctor.department.name if p.doctor and p.doctor.department else None,
            "diagnosis": p.diagnosis,
            "medications": json.loads(p.medications_json or "[]"),
            "advice": p.advice,
            "follow_up_date": p.follow_up_date.isoformat() if p.follow_up_date else None,
            "has_file": bool(p.stored_path),
            "file_name": p.file_name,
            "created_at": p.created_at.isoformat(),
        }
        for p in rows
    ]


@router.get("/prescriptions/{prescription_id}/download")
def download_my_prescription_file(
    prescription_id: int,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    p = db.get(Prescription, prescription_id)
    if not p or p.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="You are not authorized to access this prescription.")
    if not p.stored_path:
        raise HTTPException(status_code=404, detail="No attachment file for this digital prescription.")
    path = resolve_stored_file(p.stored_path)
    return FileResponse(path, filename=p.file_name or "prescription.pdf")


@router.post("/feedback", status_code=201)
def submit_feedback(
    payload: FeedbackCreateRequest,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, payload.appointment_id)
    if not appt or appt.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="Not authorized to rate this appointment.")
    if appt.status != "Completed":
        raise HTTPException(status_code=400, detail="Feedback can only be submitted after consultation is completed.")
    if appt.feedback:
        raise HTTPException(status_code=400, detail="Feedback has already been submitted for this appointment.")

    fb = PatientFeedback(
        appointment_id=appt.id,
        patient_id=patient.id,
        doctor_id=appt.doctor_id,
        rating=payload.rating,
        comment=sanitize_text(payload.comment),
    )
    db.add(fb)
    db.flush()

    doc = db.get(Doctor, appt.doctor_id)
    if doc:
        avg, cnt = (
            db.query(func.avg(PatientFeedback.rating), func.count(PatientFeedback.id))
            .filter(PatientFeedback.doctor_id == doc.id)
            .one()
        )
        doc.rating_avg = round(float(avg or 0), 2)
        doc.rating_count = int(cnt or 0)

    db.commit()
    return {"message": "Thank you for your feedback!", "rating": fb.rating}


@router.get("/notifications")
def list_notifications(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == patient.user_id)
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


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    n = db.get(Notification, notif_id)
    if not n or n.user_id != patient.user_id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"message": "Marked as read."}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(
        Notification.user_id == patient.user_id, Notification.is_read.is_(False)
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}
