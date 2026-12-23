from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import (
    Appointment,
    AppointmentQueue,
    AuditLog,
    ContactMessage,
    Department,
    Doctor,
    DoctorAvailability,
    Notification,
    Patient,
    Payment,
    Prescription,
    SystemSetting,
    User,
)
from ..schemas import (
    AdminDoctorCreate,
    AdminDoctorUpdate,
    DepartmentCreate,
    DepartmentUpdate,
    SystemSettingUpdate,
)
from ..security import get_client_ip, get_current_admin, hash_password, sanitize_text
from ..services.audit import log_audit
from ..services.booking import next_doctor_code, serialize_appointment
from ..services.notifications import notify_user

router = APIRouter(prefix="/api/admin", tags=["Hospital Administrator Portal"])


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


@router.get("/dashboard")
def admin_dashboard(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    today = date.today()
    total_patients = db.query(func.count(Patient.id)).scalar() or 0
    total_doctors = db.query(func.count(Doctor.id)).scalar() or 0
    pending_doctors = db.query(func.count(Doctor.id)).filter(Doctor.is_approved.is_(False)).scalar() or 0
    total_appointments = db.query(func.count(Appointment.id)).scalar() or 0
    today_appointments = (
        db.query(func.count(Appointment.id)).filter(Appointment.appointment_date == today).scalar() or 0
    )
    pending_appointments = (
        db.query(func.count(Appointment.id))
        .filter(Appointment.status.in_(("Pending", "Confirmed", "Rescheduled", "Arrived", "In Consultation")))
        .scalar()
        or 0
    )
    completed_appointments = (
        db.query(func.count(Appointment.id)).filter(Appointment.status == "Completed").scalar() or 0
    )
    cancelled_appointments = (
        db.query(func.count(Appointment.id)).filter(Appointment.status == "Cancelled").scalar() or 0
    )
    revenue = (
        db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "Paid").scalar() or 0
    )

    dept_stats_rows = (
        db.query(Department.id, Department.name, func.count(Appointment.id))
        .outerjoin(Appointment, Appointment.department_id == Department.id)
        .group_by(Department.id, Department.name)
        .order_by(func.count(Appointment.id).desc())
        .all()
    )

    # 7-day trend
    trend = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        cnt = db.query(func.count(Appointment.id)).filter(Appointment.appointment_date == d).scalar() or 0
        trend.append({"date": d.isoformat(), "label": d.strftime("%b %d"), "appointments": cnt})

    doctors = db.query(Doctor).all()
    avail_summary = {
        "Available": sum(1 for d in doctors if d.is_approved and d.availability_status == "Available"),
        "Busy": sum(1 for d in doctors if d.is_approved and d.availability_status == "Busy"),
        "On Leave": sum(1 for d in doctors if d.is_approved and d.availability_status == "On Leave"),
        "Unavailable": sum(1 for d in doctors if d.is_approved and d.availability_status == "Unavailable"),
        "Pending Approval": pending_doctors,
    }

    unread = (
        db.query(Notification)
        .filter(Notification.user_id == admin.id, Notification.is_read.is_(False))
        .count()
    )

    return {
        "kpis": {
            "total_patients": total_patients,
            "total_doctors": total_doctors,
            "pending_doctors": pending_doctors,
            "total_appointments": total_appointments,
            "today_appointments": today_appointments,
            "pending_appointments": pending_appointments,
            "completed_appointments": completed_appointments,
            "cancelled_appointments": cancelled_appointments,
            "total_revenue_inr": float(revenue),
            "unread_notifications": unread,
        },
        "department_breakdown": [
            {"department_id": r[0], "department_name": r[1], "count": r[2]} for r in dept_stats_rows
        ],
        "weekly_trend": trend,
        "doctor_availability": avail_summary,
    }


# ---------------------------------------------------------------------------
# A. Patient Management
# ---------------------------------------------------------------------------
@router.get("/patients")
def list_patients(
    search: Optional[str] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Patient).join(User, User.id == Patient.user_id)
    if search:
        term = f"%{search.strip().lower()}%"
        q = q.filter(
            func.lower(User.full_name).like(term)
            | func.lower(User.email).like(term)
            | func.lower(Patient.patient_code).like(term)
            | func.lower(User.mobile).like(term)
        )
    patients = q.order_by(Patient.created_at.desc()).all()
    appt_counts = dict(
        db.query(Appointment.patient_id, func.count(Appointment.id))
        .group_by(Appointment.patient_id)
        .all()
    )
    return [
        {
            "id": p.id,
            "user_id": p.user_id,
            "patient_code": p.patient_code,
            "full_name": p.user.full_name,
            "email": p.user.email,
            "mobile": p.user.mobile,
            "date_of_birth": p.date_of_birth.isoformat(),
            "gender": p.gender,
            "blood_group": p.blood_group,
            "is_active": p.user.is_active,
            "is_verified": p.user.is_verified,
            "appointments_count": appt_counts.get(p.id, 0),
            "created_at": p.created_at.isoformat(),
        }
        for p in patients
    ]


@router.patch("/patients/{patient_id}/status")
def toggle_patient_active(
    patient_id: int,
    is_active: bool,
    request: Request,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    p = db.get(Patient, patient_id)
    if not p:
        raise HTTPException(status_code=404, detail="Patient not found.")
    p.user.is_active = is_active
    db.commit()
    log_audit(
        db,
        action="PATIENT_STATUS_CHANGED",
        entity_type="patient",
        entity_id=p.id,
        user_id=admin.id,
        user_role="admin",
        details=f"is_active={is_active}",
        ip_address=get_client_ip(request),
    )
    return {"id": p.id, "is_active": is_active}


# ---------------------------------------------------------------------------
# B. Doctor Management
# ---------------------------------------------------------------------------
@router.get("/doctors")
def admin_list_doctors(
    department_id: Optional[int] = Query(None),
    approved: Optional[bool] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Doctor).join(User, User.id == Doctor.user_id)
    if department_id is not None:
        q = q.filter(Doctor.department_id == department_id)
    if approved is not None:
        q = q.filter(Doctor.is_approved.is_(approved))
    doctors = q.order_by(Doctor.created_at.desc()).all()
    return [
        {
            "id": d.id,
            "user_id": d.user_id,
            "doctor_code": d.doctor_code,
            "full_name": d.user.full_name,
            "email": d.user.email,
            "mobile": d.user.mobile,
            "is_active": d.user.is_active,
            "department_id": d.department_id,
            "department_name": d.department.name if d.department else "",
            "qualification": d.qualification,
            "experience_years": d.experience_years,
            "consultation_fee": float(d.consultation_fee),
            "avg_consultation_minutes": d.avg_consultation_minutes,
            "hospital_name": d.hospital_name,
            "hospital_location": d.hospital_location,
            "license_number": d.license_number,
            "availability_status": d.availability_status,
            "is_approved": d.is_approved,
            "rating_avg": float(d.rating_avg or 0),
            "rating_count": d.rating_count or 0,
        }
        for d in doctors
    ]


@router.post("/doctors", status_code=status.HTTP_201_CREATED)
def admin_create_doctor(
    payload: AdminDoctorCreate,
    request: Request,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="Email already in use.")
    if db.query(User).filter(User.mobile == payload.mobile.strip()).first():
        raise HTTPException(status_code=400, detail="Mobile already in use.")
    dept = db.get(Department, payload.department_id)
    if not dept:
        raise HTTPException(status_code=400, detail="Department not found.")

    user = User(
        email=email,
        mobile=payload.mobile.strip(),
        password_hash=hash_password(payload.password),
        role="doctor",
        full_name=sanitize_text(payload.full_name) or payload.full_name,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()

    doc = Doctor(
        user_id=user.id,
        department_id=dept.id,
        doctor_code=next_doctor_code(db),
        qualification=sanitize_text(payload.qualification) or payload.qualification,
        experience_years=payload.experience_years,
        consultation_fee=payload.consultation_fee,
        avg_consultation_minutes=payload.avg_consultation_minutes,
        hospital_name=sanitize_text(payload.hospital_name) or "MediConnect Indiranagar Hospital",
        hospital_location=sanitize_text(payload.hospital_location) or "MediConnect Main Hospital, Block A",
        bio=sanitize_text(payload.bio),
        photo_url=payload.photo_url,
        license_number=sanitize_text(payload.license_number),
        availability_status=payload.availability_status,
        is_approved=payload.is_approved,
    )
    db.add(doc)
    db.flush()

    # Add default Mon-Sat morning & afternoon schedule
    for day in range(0, 6):
        db.add(
            DoctorAvailability(
                doctor_id=doc.id,
                day_of_week=day,
                start_time="09:00",
                end_time="13:00",
                slot_duration_mins=15,
                max_patients=16,
            )
        )
    db.commit()

    log_audit(
        db,
        action="DOCTOR_CREATED_BY_ADMIN",
        entity_type="doctor",
        entity_id=doc.id,
        user_id=admin.id,
        user_role="admin",
        details=f"{doc.doctor_code} in {dept.name}",
        ip_address=get_client_ip(request),
    )
    return {"id": doc.id, "doctor_code": doc.doctor_code, "message": "Doctor added successfully."}


@router.put("/doctors/{doctor_id}")
def admin_update_doctor(
    doctor_id: int,
    payload: AdminDoctorUpdate,
    request: Request,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doc = db.get(Doctor, doctor_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    was_approved = doc.is_approved
    if payload.full_name is not None:
        doc.user.full_name = sanitize_text(payload.full_name) or doc.user.full_name
    if payload.mobile is not None:
        doc.user.mobile = payload.mobile.strip()
    if payload.department_id is not None:
        dept = db.get(Department, payload.department_id)
        if not dept:
            raise HTTPException(status_code=400, detail="Department not found.")
        doc.department_id = dept.id
    if payload.qualification is not None:
        doc.qualification = sanitize_text(payload.qualification) or doc.qualification
    if payload.experience_years is not None:
        doc.experience_years = payload.experience_years
    if payload.consultation_fee is not None:
        doc.consultation_fee = payload.consultation_fee
    if payload.avg_consultation_minutes is not None:
        doc.avg_consultation_minutes = payload.avg_consultation_minutes
    if payload.hospital_name is not None:
        doc.hospital_name = sanitize_text(payload.hospital_name) or doc.hospital_name
    if payload.hospital_location is not None:
        doc.hospital_location = sanitize_text(payload.hospital_location) or doc.hospital_location
    if payload.bio is not None:
        doc.bio = sanitize_text(payload.bio)
    if payload.license_number is not None:
        doc.license_number = sanitize_text(payload.license_number)
    if payload.availability_status is not None:
        doc.availability_status = payload.availability_status
    if payload.is_active is not None:
        doc.user.is_active = payload.is_active
    if payload.is_approved is not None:
        doc.is_approved = payload.is_approved
        if payload.is_approved and not was_approved:
            doc.user.is_verified = True
            if doc.availability_status == "Unavailable":
                doc.availability_status = "Available"
            # Give newly approved doctor a default schedule if empty
            if not doc.availabilities:
                for day in range(0, 6):
                    db.add(
                        DoctorAvailability(
                            doctor_id=doc.id,
                            day_of_week=day,
                            start_time="09:00",
                            end_time="13:00",
                            slot_duration_mins=15,
                            max_patients=16,
                        )
                    )
            notify_user(
                db,
                doc.user_id,
                title="Doctor Account Approved",
                message="Your MediConnect doctor account has been verified and approved. You can now log in to the Doctor Portal.",
                notification_type="doctor_approved",
                related_entity="doctor",
                related_entity_id=doc.id,
            )

    db.commit()
    log_audit(
        db,
        action="DOCTOR_UPDATED_BY_ADMIN",
        entity_type="doctor",
        entity_id=doc.id,
        user_id=admin.id,
        user_role="admin",
        details=f"approved={doc.is_approved}, active={doc.user.is_active}",
        ip_address=get_client_ip(request),
    )
    return {"id": doc.id, "is_approved": doc.is_approved, "is_active": doc.user.is_active, "message": "Doctor updated."}


# ---------------------------------------------------------------------------
# C. Department Management
# ---------------------------------------------------------------------------
@router.get("/departments")
def admin_list_departments(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    depts = db.query(Department).order_by(Department.display_order.asc(), Department.name.asc()).all()
    counts = dict(
        db.query(Doctor.department_id, func.count(Doctor.id)).group_by(Doctor.department_id).all()
    )
    return [
        {
            "id": d.id,
            "name": d.name,
            "slug": d.slug,
            "icon": d.icon,
            "description": d.description,
            "common_symptoms": d.common_symptoms,
            "is_active": d.is_active,
            "display_order": d.display_order,
            "doctor_count": counts.get(d.id, 0),
        }
        for d in depts
    ]


@router.post("/departments", status_code=201)
def admin_create_department(
    payload: DepartmentCreate,
    request: Request,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    slug = payload.slug or _slugify(payload.name)
    if db.query(Department).filter((Department.name == payload.name) | (Department.slug == slug)).first():
        raise HTTPException(status_code=400, detail="Department with this name or slug already exists.")
    dept = Department(
        name=sanitize_text(payload.name) or payload.name,
        slug=slug,
        icon=payload.icon,
        description=sanitize_text(payload.description) or payload.description,
        common_symptoms=sanitize_text(payload.common_symptoms),
        is_active=payload.is_active,
        display_order=payload.display_order,
    )
    db.add(dept)
    db.commit()
    log_audit(
        db,
        action="DEPARTMENT_CREATED",
        entity_type="department",
        entity_id=dept.id,
        user_id=admin.id,
        user_role="admin",
        details=dept.name,
        ip_address=get_client_ip(request),
    )
    return {"id": dept.id, "name": dept.name, "slug": dept.slug}


@router.put("/departments/{dept_id}")
def admin_update_department(
    dept_id: int,
    payload: DepartmentUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    dept = db.get(Department, dept_id)
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if payload.name is not None:
        dept.name = sanitize_text(payload.name) or dept.name
    if payload.icon is not None:
        dept.icon = payload.icon
    if payload.description is not None:
        dept.description = sanitize_text(payload.description) or dept.description
    if payload.common_symptoms is not None:
        dept.common_symptoms = sanitize_text(payload.common_symptoms)
    if payload.is_active is not None:
        dept.is_active = payload.is_active
    if payload.display_order is not None:
        dept.display_order = payload.display_order
    db.commit()
    return {"id": dept.id, "name": dept.name, "is_active": dept.is_active}


# ---------------------------------------------------------------------------
# D. Appointment & Queue Management
# ---------------------------------------------------------------------------
@router.get("/appointments")
def admin_list_appointments(
    department_id: Optional[int] = Query(None),
    doctor_id: Optional[int] = Query(None),
    target_date: Optional[date] = Query(None, alias="date"),
    status_filter: Optional[str] = Query(None, alias="status"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Appointment)
    if department_id is not None:
        q = q.filter(Appointment.department_id == department_id)
    if doctor_id is not None:
        q = q.filter(Appointment.doctor_id == doctor_id)
    if target_date is not None:
        q = q.filter(Appointment.appointment_date == target_date)
    if status_filter:
        q = q.filter(Appointment.status == status_filter)
    appts = q.order_by(Appointment.appointment_date.desc(), Appointment.time_slot.desc()).all()
    return [serialize_appointment(db, a, include_patient_details=True) for a in appts]


@router.get("/queues")
def admin_list_queues(
    target_date: Optional[date] = Query(None, alias="date"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    qdate = target_date or date.today()
    entries = (
        db.query(AppointmentQueue)
        .filter(AppointmentQueue.queue_date == qdate)
        .order_by(AppointmentQueue.doctor_id.asc(), AppointmentQueue.token_number.asc())
        .all()
    )
    grouped: dict[int, dict] = {}
    for e in entries:
        a = e.appointment
        if e.doctor_id not in grouped:
            grouped[e.doctor_id] = {
                "doctor_id": e.doctor_id,
                "doctor_name": a.doctor.user.full_name,
                "department_name": a.department.name,
                "items": [],
            }
        grouped[e.doctor_id]["items"].append(
            {
                "appointment_id": a.id,
                "registration_number": a.registration_number,
                "token_number": e.token_number,
                "queue_status": e.queue_status,
                "estimated_wait_mins": e.estimated_wait_mins,
                "patient_name": a.patient.user.full_name,
                "time_slot": a.time_slot,
            }
        )
    return {"date": qdate.isoformat(), "doctors": list(grouped.values())}


# ---------------------------------------------------------------------------
# E. Audit Logs, Database Monitor, Settings & Contact Messages
# ---------------------------------------------------------------------------
@router.get("/audit-logs")
def admin_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    action: Optional[str] = Query(None),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action.like(f"%{action.strip().upper()}%"))
    rows = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "user_id": r.user_id,
            "user_role": r.user_role,
            "action": r.action,
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "details": r.details,
            "ip_address": r.ip_address,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/database-status")
def admin_database_status(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    url = settings.DATABASE_URL.lower()
    if url.startswith("postgres"):
        engine_name = "PostgreSQL"
    elif url.startswith("mysql"):
        engine_name = "MySQL / MariaDB (XAMPP)"
    else:
        engine_name = "SQLite (Dev Mode)"
    return {
        "engine": engine_name,
        "status": "healthy",
        "tables": {
            "users": db.query(func.count(User.id)).scalar() or 0,
            "patients": db.query(func.count(Patient.id)).scalar() or 0,
            "doctors": db.query(func.count(Doctor.id)).scalar() or 0,
            "departments": db.query(func.count(Department.id)).scalar() or 0,
            "appointments": db.query(func.count(Appointment.id)).scalar() or 0,
            "doctor_availability": db.query(func.count(DoctorAvailability.id)).scalar() or 0,
            "appointment_queue": db.query(func.count(AppointmentQueue.id)).scalar() or 0,
            "prescriptions": db.query(func.count(Prescription.id)).scalar() or 0,
            "payments": db.query(func.count(Payment.id)).scalar() or 0,
            "notifications": db.query(func.count(Notification.id)).scalar() or 0,
            "audit_logs": db.query(func.count(AuditLog.id)).scalar() or 0,
        },
        "contact_messages_open": db.query(func.count(ContactMessage.id))
        .filter(ContactMessage.status == "Open")
        .scalar()
        or 0,
    }


@router.get("/settings")
def get_system_settings(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(SystemSetting).all()
    data = {r.setting_key: r.setting_val for r in rows}
    if not data:
        data = {
            "hospital_name": settings.HOSPITAL_NAME,
            "hospital_address": settings.HOSPITAL_ADDRESS,
            "hospital_phone": settings.HOSPITAL_PHONE,
            "hospital_email": settings.HOSPITAL_EMAIL,
            "default_slot_mins": "15",
            "max_booking_days_ahead": "30",
        }
    return data


@router.put("/settings")
def update_system_settings(
    payload: SystemSettingUpdate,
    request: Request,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    for key, val in payload.settings.items():
        clean_key = sanitize_text(str(key)) or str(key)
        clean_val = sanitize_text(str(val)) or ""
        row = db.query(SystemSetting).filter(SystemSetting.setting_key == clean_key).first()
        if row:
            row.setting_val = clean_val
        else:
            db.add(SystemSetting(setting_key=clean_key, setting_val=clean_val))
    db.commit()
    log_audit(
        db,
        action="SETTINGS_UPDATED",
        entity_type="system_settings",
        user_id=admin.id,
        user_role="admin",
        details=", ".join(payload.settings.keys()),
        ip_address=get_client_ip(request),
    )
    return {"message": "System settings updated."}


@router.get("/contact-messages")
def list_contact_messages(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(ContactMessage).order_by(ContactMessage.created_at.desc()).limit(50).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "email": r.email,
            "phone": r.phone,
            "subject": r.subject,
            "message": r.message,
            "status": r.status,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/notifications")
def admin_notifications(admin: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == admin.id)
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
