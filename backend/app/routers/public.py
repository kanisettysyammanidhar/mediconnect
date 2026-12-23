from __future__ import annotations

from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import ContactMessage, Department, Doctor, DoctorAvailability, Hospital, PatientFeedback, User
from ..schemas import ContactMessageRequest
from ..security import sanitize_text
from ..services.booking import generate_slots_for_date

router = APIRouter(prefix="/api/public", tags=["Public"])

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def serialize_doctor_public(doc: Doctor) -> dict:
    days_active = sorted({a.day_of_week for a in doc.availabilities if a.is_active})
    return {
        "id": doc.id,
        "doctor_code": doc.doctor_code,
        "full_name": doc.user.full_name if doc.user else "",
        "department_id": doc.department_id,
        "department_name": doc.department.name if doc.department else "",
        "department_slug": doc.department.slug if doc.department else "",
        "qualification": doc.qualification,
        "experience_years": doc.experience_years,
        "consultation_fee": float(doc.consultation_fee),
        "avg_consultation_minutes": doc.avg_consultation_minutes,
        "hospital_name": doc.hospital_name,
        "hospital_location": doc.hospital_location,
        "bio": doc.bio,
        "photo_url": doc.photo_url,
        "availability_status": doc.availability_status,
        "rating_avg": float(doc.rating_avg or 0),
        "rating_count": doc.rating_count or 0,
        "available_days": [DAY_NAMES[d] for d in days_active if 0 <= d <= 6],
        "available_day_numbers": days_active,
        "availability_windows": [
            {
                "id": a.id,
                "day_of_week": a.day_of_week,
                "day_name": DAY_NAMES[a.day_of_week],
                "start_time": a.start_time,
                "end_time": a.end_time,
                "slot_duration_mins": a.slot_duration_mins,
                "max_patients": a.max_patients,
            }
            for a in sorted(doc.availabilities, key=lambda x: (x.day_of_week, x.start_time))
            if a.is_active
        ],
    }


@router.get("/hospital-info")
def hospital_info(db: Session = Depends(get_db)):
    dept_count = db.query(func.count(Department.id)).filter(Department.is_active.is_(True)).scalar() or 0
    doc_count = (
        db.query(func.count(Doctor.id))
        .join(User, User.id == Doctor.user_id)
        .filter(Doctor.is_approved.is_(True), User.is_active.is_(True))
        .scalar()
        or 0
    )
    return {
        "name": settings.HOSPITAL_NAME,
        "address": settings.HOSPITAL_ADDRESS,
        "phone": settings.HOSPITAL_PHONE,
        "email": settings.HOSPITAL_EMAIL,
        "lat": settings.HOSPITAL_LAT,
        "lng": settings.HOSPITAL_LNG,
        "departments_count": dept_count,
        "doctors_count": doc_count,
        "disclaimer": (
            "MediConnect helps you find appropriate medical departments and specialists. "
            "It does not provide an automated medical diagnosis or replace professional medical advice."
        ),
    }


@router.get("/hospitals")
def list_hospitals(db: Session = Depends(get_db)):
    hospitals = (
        db.query(Hospital)
        .filter(Hospital.is_active.is_(True))
        .order_by(Hospital.id.asc())
        .all()
    )
    stats_rows = (
        db.query(
            Doctor.hospital_name,
            func.count(Doctor.id),
            func.count(func.distinct(Doctor.department_id)),
        )
        .join(User, User.id == Doctor.user_id)
        .filter(Doctor.is_approved.is_(True), User.is_active.is_(True))
        .group_by(Doctor.hospital_name)
        .all()
    )
    stats_map = {r[0]: (int(r[1]), int(r[2])) for r in stats_rows}

    if hospitals:
        return [
            {
                "id": h.id,
                "name": h.name,
                "city": h.city,
                "address": h.address,
                "phone": h.phone,
                "doctor_count": stats_map.get(h.name, (0, 0))[0],
                "department_count": stats_map.get(h.name, (0, 0))[1],
            }
            for h in hospitals
        ]

    # Fallback if hospitals table is empty
    return [
        {
            "name": name,
            "address": settings.HOSPITAL_ADDRESS,
            "doctor_count": counts[0],
            "department_count": counts[1],
        }
        for name, counts in sorted(stats_map.items())
    ]


@router.get("/departments")
def list_departments(
    hospital_name: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    depts = (
        db.query(Department)
        .filter(Department.is_active.is_(True))
        .order_by(Department.display_order.asc(), Department.name.asc())
        .all()
    )
    count_q = (
        db.query(Doctor.department_id, func.count(Doctor.id))
        .join(User, User.id == Doctor.user_id)
        .filter(Doctor.is_approved.is_(True), User.is_active.is_(True))
    )
    if hospital_name:
        count_q = count_q.filter(Doctor.hospital_name == hospital_name.strip())
    counts = dict(count_q.group_by(Doctor.department_id).all())
    return [
        {
            "id": d.id,
            "name": d.name,
            "slug": d.slug,
            "icon": d.icon,
            "description": d.description,
            "common_symptoms": d.common_symptoms,
            "doctor_count": counts.get(d.id, 0),
        }
        for d in depts
    ]


@router.get("/doctors")
def list_doctors(
    hospital_name: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    department_slug: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    availability_status: Optional[str] = Query(None),
    min_experience: Optional[int] = Query(None, ge=0),
    max_fee: Optional[float] = Query(None, ge=0),
    sort_by: str = Query("recommended", pattern="^(recommended|experience|fee_low|fee_high|rating)$"),
    db: Session = Depends(get_db),
):
    q = (
        db.query(Doctor)
        .join(User, User.id == Doctor.user_id)
        .join(Department, Department.id == Doctor.department_id)
        .filter(Doctor.is_approved.is_(True), User.is_active.is_(True), Department.is_active.is_(True))
    )
    if hospital_name:
        q = q.filter(Doctor.hospital_name == hospital_name.strip())
    if department_id is not None:
        q = q.filter(Doctor.department_id == department_id)
    if department_slug:
        q = q.filter(Department.slug == department_slug.strip().lower())
    if availability_status:
        q = q.filter(Doctor.availability_status == availability_status)
    if min_experience is not None:
        q = q.filter(Doctor.experience_years >= min_experience)
    if max_fee is not None:
        q = q.filter(Doctor.consultation_fee <= max_fee)
    if search:
        term = f"%{search.strip().lower()}%"
        q = q.filter(
            func.lower(User.full_name).like(term)
            | func.lower(Department.name).like(term)
            | func.lower(Doctor.qualification).like(term)
        )

    doctors = q.all()
    if sort_by == "experience":
        doctors.sort(key=lambda d: d.experience_years, reverse=True)
    elif sort_by == "fee_low":
        doctors.sort(key=lambda d: float(d.consultation_fee))
    elif sort_by == "fee_high":
        doctors.sort(key=lambda d: float(d.consultation_fee), reverse=True)
    elif sort_by == "rating":
        doctors.sort(key=lambda d: (float(d.rating_avg or 0), d.rating_count or 0), reverse=True)
    else:
        # Smart recommendation: Available first, higher rating, more experience
        doctors.sort(
            key=lambda d: (
                1 if d.availability_status == "Available" else 0,
                float(d.rating_avg or 0),
                d.experience_years,
            ),
            reverse=True,
        )

    return [serialize_doctor_public(d) for d in doctors]


@router.get("/doctors/{doctor_id}")
def get_doctor_detail(doctor_id: int, db: Session = Depends(get_db)):
    doc = (
        db.query(Doctor)
        .join(User, User.id == Doctor.user_id)
        .filter(Doctor.id == doctor_id, Doctor.is_approved.is_(True), User.is_active.is_(True))
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    data = serialize_doctor_public(doc)
    reviews = (
        db.query(PatientFeedback)
        .filter(PatientFeedback.doctor_id == doctor_id)
        .order_by(PatientFeedback.created_at.desc())
        .limit(10)
        .all()
    )
    data["reviews"] = [
        {
            "id": r.id,
            "rating": r.rating,
            "comment": r.comment,
            "created_at": r.created_at.isoformat(),
        }
        for r in reviews
    ]
    return data


@router.get("/doctors/{doctor_id}/available-dates")
def get_doctor_available_dates(
    doctor_id: int,
    days_ahead: int = Query(14, ge=1, le=30),
    db: Session = Depends(get_db),
):
    doc = db.get(Doctor, doctor_id)
    if not doc or not doc.is_approved:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    results = []
    today = date.today()
    for i in range(days_ahead):
        d = today + timedelta(days=i)
        slots = generate_slots_for_date(db, doctor_id, d)
        avail_count = sum(1 for s in slots if s["is_available"])
        if slots:
            results.append(
                {
                    "date": d.isoformat(),
                    "day_name": DAY_NAMES[d.weekday()],
                    "total_slots": len(slots),
                    "available_slots": avail_count,
                }
            )
    return results


@router.get("/doctors/{doctor_id}/slots")
def get_doctor_slots(
    doctor_id: int,
    target_date: date = Query(..., alias="date"),
    db: Session = Depends(get_db),
):
    doc = db.get(Doctor, doctor_id)
    if not doc or not doc.is_approved:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    if target_date < date.today():
        return {"date": target_date.isoformat(), "doctor_id": doctor_id, "slots": []}
    slots = generate_slots_for_date(db, doctor_id, target_date)
    return {"date": target_date.isoformat(), "doctor_id": doctor_id, "slots": slots}


@router.post("/contact", status_code=201)
def submit_contact_message(payload: ContactMessageRequest, db: Session = Depends(get_db)):
    msg = ContactMessage(
        name=sanitize_text(payload.name) or payload.name,
        email=payload.email.lower().strip(),
        phone=payload.phone.strip() if payload.phone else None,
        subject=sanitize_text(payload.subject) or payload.subject,
        message=sanitize_text(payload.message) or payload.message,
    )
    db.add(msg)
    db.commit()
    return {"id": msg.id, "message": "Thank you for contacting MediConnect. Our team will respond shortly."}
