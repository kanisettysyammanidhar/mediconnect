from __future__ import annotations

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import (
    Appointment,
    AppointmentQueue,
    Department,
    Doctor,
    Patient,
    Payment,
    User,
)
from ..schemas import (
    AppointmentCancelRequest,
    AppointmentCreateRequest,
    AppointmentRescheduleRequest,
    PaymentOrderRequest,
    PaymentVerifyRequest,
)
from ..security import get_client_ip, get_current_patient, get_current_user, sanitize_text
from ..services.audit import log_audit
from ..services.booking import (
    calculate_times_for_slot,
    generate_slots_for_date,
    next_registration_number,
    next_token_number,
    recalculate_doctor_queue_waits,
    serialize_appointment,
)
from ..services.notifications import notify_admins, notify_user
from ..services.payments import create_razorpay_order, verify_razorpay_signature

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


@router.post("", status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: AppointmentCreateRequest,
    request: Request,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    if payload.appointment_date < date.today():
        raise HTTPException(status_code=400, detail="Cannot book an appointment in the past.")

    dept = db.get(Department, payload.department_id)
    if not dept or not dept.is_active:
        raise HTTPException(status_code=400, detail="Selected medical department is invalid.")

    doctor = db.get(Doctor, payload.doctor_id)
    if not doctor or not doctor.is_approved or not doctor.user.is_active:
        raise HTTPException(status_code=404, detail="Selected doctor is not available.")

    # Enforce strict specialist matching rule
    if doctor.department_id != dept.id:
        raise HTTPException(
            status_code=400,
            detail="Selected doctor does not belong to the chosen medical department.",
        )

    # Enforce hospital matching rule when hospital_name is specified
    if payload.hospital_name and doctor.hospital_name != payload.hospital_name.strip():
        raise HTTPException(
            status_code=400,
            detail=f"Selected doctor does not practice at {payload.hospital_name}.",
        )

    # Check slot exists in doctor's schedule for that date
    slots = generate_slots_for_date(db, doctor.id, payload.appointment_date)
    if slots:
        match = next((s for s in slots if s["time_slot"] == payload.time_slot), None)
        if not match:
            raise HTTPException(
                status_code=400,
                detail=f"Time slot {payload.time_slot} is outside the doctor's consultation schedule for this date.",
            )
        if match["is_booked"]:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This time slot has already been booked. Please select another available slot.",
            )
        if match["is_past"]:
            raise HTTPException(status_code=400, detail="This time slot has already passed today.")

    # Double-check active booking uniqueness before insert
    existing = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == payload.appointment_date,
            Appointment.time_slot == payload.time_slot,
            Appointment.status != "Cancelled",
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This doctor and time slot is already booked. Please pick another slot.",
        )

    reg_no = next_registration_number(db)
    token_no = next_token_number(db, doctor.id, payload.appointment_date)
    active_ahead = (
        db.query(AppointmentQueue)
        .filter(
            AppointmentQueue.doctor_id == doctor.id,
            AppointmentQueue.queue_date == payload.appointment_date,
            AppointmentQueue.queue_status.in_(("Waiting", "Arrived", "In Consultation")),
        )
        .count()
    )
    est_reporting, est_consult = calculate_times_for_slot(
        payload.time_slot, active_ahead, doctor.avg_consultation_minutes
    )

    appt = Appointment(
        registration_number=reg_no,
        patient_id=patient.id,
        doctor_id=doctor.id,
        department_id=dept.id,
        hospital_name=doctor.hospital_name,
        symptom_description=sanitize_text(payload.symptom_description) or payload.symptom_description,
        appointment_date=payload.appointment_date,
        time_slot=payload.time_slot,
        estimated_reporting_time=est_reporting,
        estimated_consultation_time=est_consult,
        status="Confirmed",
        parent_appointment_id=payload.parent_appointment_id,
    )
    db.add(appt)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Double booking prevented: this doctor and time slot was just reserved.",
        )

    queue_entry = AppointmentQueue(
        appointment_id=appt.id,
        doctor_id=doctor.id,
        queue_date=payload.appointment_date,
        token_number=token_no,
        queue_status="Waiting",
        estimated_wait_mins=active_ahead * doctor.avg_consultation_minutes,
    )
    db.add(queue_entry)

    payment = Payment(
        appointment_id=appt.id,
        patient_id=patient.id,
        amount=doctor.consultation_fee,
        currency="INR",
        provider="razorpay" if payload.payment_method == "razorpay" else "hospital_desk",
        status="Pending" if payload.payment_method == "razorpay" else "Pay at Hospital",
    )
    db.add(payment)
    db.flush()

    # Targeted notifications: ONLY patient, selected doctor, and authorized hospital admins
    notify_user(
        db,
        patient.user_id,
        title="Appointment Confirmed",
        message=(
            f"Appointment {reg_no} confirmed with {doctor.user.full_name} ({dept.name}) on "
            f"{payload.appointment_date.isoformat()} at {payload.time_slot}. Token #{token_no:02d}."
        ),
        notification_type="booking_confirmed",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    notify_user(
        db,
        doctor.user_id,
        title="New Appointment Assigned",
        message=(
            f"Patient {patient.user.full_name} ({patient.patient_code}) booked {reg_no} "
            f"for {payload.appointment_date.isoformat()} at {payload.time_slot} (Token #{token_no:02d})."
        ),
        notification_type="new_appointment",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    notify_admins(
        db,
        title="New Appointment Booked",
        message=f"{reg_no}: {patient.user.full_name} with {doctor.user.full_name} ({dept.name}).",
        notification_type="admin_booking",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    db.commit()

    log_audit(
        db,
        action="APPOINTMENT_BOOKED",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=patient.user_id,
        user_role="patient",
        details=f"Reg={reg_no}, Doctor={doctor.id}, Dept={dept.id}, Token={token_no}",
        ip_address=get_client_ip(request),
    )

    db.refresh(appt)
    result = serialize_appointment(db, appt)
    result["hospital_address"] = settings.HOSPITAL_ADDRESS
    result["hospital_name"] = appt.hospital_name or settings.HOSPITAL_NAME
    return result


@router.get("/{appointment_id}")
def get_appointment(
    appointment_id: int,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, appointment_id)
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    # Strict RBAC & data isolation check
    include_patient_details = False
    if current_user.role == "patient":
        patient = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not patient or appt.patient_id != patient.id:
            raise HTTPException(status_code=403, detail="You are not authorized to view this appointment.")
    elif current_user.role == "doctor":
        doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not doctor or appt.doctor_id != doctor.id:
            raise HTTPException(status_code=403, detail="This appointment is not assigned to you.")
        include_patient_details = True
    elif current_user.role == "admin":
        include_patient_details = True
    else:
        raise HTTPException(status_code=403, detail="Forbidden.")

    log_audit(
        db,
        action="APPOINTMENT_VIEWED",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=current_user.id,
        user_role=current_user.role,
        ip_address=get_client_ip(request),
    )

    data = serialize_appointment(db, appt, include_patient_details=include_patient_details)
    data["hospital_address"] = settings.HOSPITAL_ADDRESS
    data["hospital_name"] = appt.hospital_name or settings.HOSPITAL_NAME
    data["hospital_phone"] = settings.HOSPITAL_PHONE
    return data


@router.post("/{appointment_id}/cancel")
def cancel_appointment(
    appointment_id: int,
    payload: AppointmentCancelRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, appointment_id)
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    if current_user.role == "patient":
        p = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not p or appt.patient_id != p.id:
            raise HTTPException(status_code=403, detail="Not authorized to cancel this appointment.")
    elif current_user.role == "doctor":
        d = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
        if not d or appt.doctor_id != d.id:
            raise HTTPException(status_code=403, detail="Not authorized to cancel this appointment.")

    if appt.status in ("Completed", "Cancelled"):
        raise HTTPException(status_code=400, detail=f"Appointment is already {appt.status}.")

    appt.status = "Cancelled"
    appt.cancellation_reason = sanitize_text(payload.reason) or "Cancelled"
    if appt.queue_entry:
        appt.queue_entry.queue_status = "Cancelled"
        appt.queue_entry.estimated_wait_mins = 0
        recalculate_doctor_queue_waits(db, appt.doctor_id, appt.appointment_date)

    notify_user(
        db,
        appt.patient.user_id,
        title="Appointment Cancelled",
        message=f"Appointment {appt.registration_number} on {appt.appointment_date.isoformat()} at {appt.time_slot} was cancelled.",
        notification_type="booking_cancelled",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    notify_user(
        db,
        appt.doctor.user_id,
        title="Appointment Cancelled",
        message=f"Appointment {appt.registration_number} ({appt.patient.user.full_name}) on {appt.appointment_date.isoformat()} was cancelled.",
        notification_type="booking_cancelled",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    db.commit()

    log_audit(
        db,
        action="APPOINTMENT_CANCELLED",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=current_user.id,
        user_role=current_user.role,
        details=appt.cancellation_reason,
        ip_address=get_client_ip(request),
    )
    return serialize_appointment(db, appt)


@router.post("/{appointment_id}/reschedule")
def reschedule_appointment(
    appointment_id: int,
    payload: AppointmentRescheduleRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, appointment_id)
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found.")

    if current_user.role == "patient":
        p = db.query(Patient).filter(Patient.user_id == current_user.id).first()
        if not p or appt.patient_id != p.id:
            raise HTTPException(status_code=403, detail="Not authorized to reschedule this appointment.")
    elif current_user.role == "doctor":
        raise HTTPException(status_code=403, detail="Doctors cannot directly reschedule; please contact admin.")

    if appt.status in ("Completed", "Cancelled"):
        raise HTTPException(status_code=400, detail=f"Cannot reschedule a {appt.status} appointment.")
    if payload.new_date < date.today():
        raise HTTPException(status_code=400, detail="New date cannot be in the past.")

    conflict = (
        db.query(Appointment)
        .filter(
            Appointment.id != appt.id,
            Appointment.doctor_id == appt.doctor_id,
            Appointment.appointment_date == payload.new_date,
            Appointment.time_slot == payload.new_time_slot,
            Appointment.status != "Cancelled",
        )
        .first()
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The requested new time slot is already booked. Please choose another.",
        )

    old_date = appt.appointment_date
    old_slot = appt.time_slot
    appt.appointment_date = payload.new_date
    appt.time_slot = payload.new_time_slot
    est_rep, est_cons = calculate_times_for_slot(
        payload.new_time_slot, 0, appt.doctor.avg_consultation_minutes
    )
    appt.estimated_reporting_time = est_rep
    appt.estimated_consultation_time = est_cons
    appt.status = "Rescheduled"

    if appt.queue_entry:
        new_token = next_token_number(db, appt.doctor_id, payload.new_date)
        appt.queue_entry.queue_date = payload.new_date
        appt.queue_entry.token_number = new_token
        appt.queue_entry.queue_status = "Waiting"
        recalculate_doctor_queue_waits(db, appt.doctor_id, old_date)
        recalculate_doctor_queue_waits(db, appt.doctor_id, payload.new_date)

    notify_user(
        db,
        appt.patient.user_id,
        title="Appointment Rescheduled",
        message=(
            f"Appointment {appt.registration_number} moved from {old_date.isoformat()} {old_slot} "
            f"to {payload.new_date.isoformat()} {payload.new_time_slot}."
        ),
        notification_type="booking_rescheduled",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    notify_user(
        db,
        appt.doctor.user_id,
        title="Appointment Rescheduled",
        message=(
            f"Appointment {appt.registration_number} ({appt.patient.user.full_name}) moved from "
            f"{old_date.isoformat()} {old_slot} to {payload.new_date.isoformat()} {payload.new_time_slot}."
        ),
        notification_type="booking_rescheduled",
        related_entity="appointment",
        related_entity_id=appt.id,
    )
    db.commit()

    log_audit(
        db,
        action="APPOINTMENT_RESCHEDULED",
        entity_type="appointment",
        entity_id=appt.id,
        user_id=current_user.id,
        user_role=current_user.role,
        details=f"{old_date} {old_slot} -> {payload.new_date} {payload.new_time_slot}",
        ip_address=get_client_ip(request),
    )
    return serialize_appointment(db, appt)


@router.post("/payments/create-order")
def create_payment_order(
    payload: PaymentOrderRequest,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    appt = db.get(Appointment, payload.appointment_id)
    if not appt or appt.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="Unauthorized appointment access.")

    payment = db.query(Payment).filter(Payment.appointment_id == appt.id).order_by(Payment.id.desc()).first()
    if not payment:
        payment = Payment(
            appointment_id=appt.id,
            patient_id=patient.id,
            amount=appt.doctor.consultation_fee,
            currency="INR",
            provider="razorpay",
            status="Pending",
        )
        db.add(payment)
        db.flush()

    order = create_razorpay_order(payment.amount, receipt=appt.registration_number, currency=payment.currency)
    payment.provider = "razorpay"
    payment.provider_order_id = order["order_id"]
    db.commit()
    return {"payment_id": payment.id, **order}


@router.post("/payments/verify")
def verify_payment(
    payload: PaymentVerifyRequest,
    patient: Patient = Depends(get_current_patient),
    db: Session = Depends(get_db),
):
    payment = db.get(Payment, payload.payment_id)
    if not payment or payment.patient_id != patient.id:
        raise HTTPException(status_code=403, detail="Unauthorized payment record.")

    if not verify_razorpay_signature(
        payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature
    ):
        payment.status = "Failed"
        db.commit()
        raise HTTPException(status_code=400, detail="Payment signature verification failed.")

    payment.provider_order_id = payload.razorpay_order_id
    payment.provider_payment_id = payload.razorpay_payment_id
    payment.provider_signature = payload.razorpay_signature
    payment.status = "Paid"
    payment.paid_at = datetime.now(timezone.utc)
    notify_user(
        db,
        patient.user_id,
        title="Payment Received",
        message=f"Payment of INR {float(payment.amount):.2f} confirmed (Ref: {payload.razorpay_payment_id}).",
        notification_type="payment",
        related_entity="appointment",
        related_entity_id=payment.appointment_id,
    )
    db.commit()
    return {"status": "Paid", "payment_id": payment.id, "paid_at": payment.paid_at.isoformat()}
