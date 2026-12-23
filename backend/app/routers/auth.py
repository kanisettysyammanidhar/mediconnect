from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Department, Doctor, Patient, User
from ..schemas import (
    DoctorRegisterRequest,
    ForgotPasswordRequest,
    LoginRequest,
    PatientRegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UserSummary,
    VerifyAccountRequest,
)
from ..security import (
    create_access_token,
    get_client_ip,
    get_current_user,
    hash_password,
    sanitize_text,
    verify_password,
)
from ..services.audit import log_audit
from ..services.booking import next_doctor_code, next_patient_code
from ..services.notifications import notify_admins, notify_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _build_user_summary(user: User, db: Session) -> UserSummary:
    summary = UserSummary(
        id=user.id,
        email=user.email,
        mobile=user.mobile,
        role=user.role,
        full_name=user.full_name,
        is_active=user.is_active,
        is_verified=user.is_verified,
    )
    if user.role == "patient":
        p = db.query(Patient).filter(Patient.user_id == user.id).first()
        if p:
            summary.patient_id = p.id
            summary.patient_code = p.patient_code
    elif user.role == "doctor":
        d = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if d:
            summary.doctor_id = d.id
            summary.doctor_code = d.doctor_code
            summary.department_id = d.department_id
            summary.department_name = d.department.name if d.department else None
            summary.is_approved = d.is_approved
    return summary


def _set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="mediconnect_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=False,  # Set True behind HTTPS in production
        max_age=60 * 60 * 12,
    )


@router.post("/register/patient", status_code=status.HTTP_201_CREATED)
def register_patient(
    payload: PatientRegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()
    mobile = payload.mobile.strip()

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if db.query(User).filter(User.mobile == mobile).first():
        raise HTTPException(status_code=400, detail="An account with this mobile number already exists.")

    verif_code = f"{secrets.randbelow(900000) + 100000}"

    user = User(
        email=email,
        mobile=mobile,
        password_hash=hash_password(payload.password),
        role="patient",
        full_name=sanitize_text(payload.full_name) or payload.full_name,
        is_active=True,
        is_verified=False,
        verification_code=verif_code,
    )
    db.add(user)
    db.flush()

    patient_code = next_patient_code(db)
    clean_name = sanitize_text(payload.full_name) or payload.full_name
    patient = Patient(
        user_id=user.id,
        patient_code=patient_code,
        full_name=clean_name,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        blood_group=payload.blood_group,
        address=sanitize_text(payload.address) or payload.address,
    )
    db.add(patient)
    db.flush()

    notify_user(
        db,
        user.id,
        title="Welcome to MediConnect",
        message=(
            f"Your patient account has been created successfully. "
            f"Your unique Patient ID is {patient_code}. "
            f"Verification code: {verif_code}."
        ),
        notification_type="welcome",
        related_entity="patient",
        related_entity_id=patient.id,
    )
    notify_admins(
        db,
        title="New Patient Registered",
        message=f"{user.full_name} ({patient_code}) registered on MediConnect.",
        notification_type="admin",
        related_entity="patient",
        related_entity_id=patient.id,
    )
    db.commit()

    log_audit(
        db,
        action="PATIENT_REGISTERED",
        entity_type="patient",
        entity_id=patient.id,
        user_id=user.id,
        user_role=user.role,
        details=f"Registered patient {patient_code}",
        ip_address=get_client_ip(request),
    )

    token = create_access_token(user.id, user.role, user.email)
    _set_auth_cookie(response, token)

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _build_user_summary(user, db).model_dump(),
        "verification_code_demo": verif_code,
        "message": f"Registration successful! Your Patient ID is {patient_code}.",
    }


@router.post("/register/doctor", status_code=status.HTTP_201_CREATED)
def register_doctor(
    payload: DoctorRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()
    mobile = payload.mobile.strip()

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    if db.query(User).filter(User.mobile == mobile).first():
        raise HTTPException(status_code=400, detail="An account with this mobile number already exists.")

    dept = db.get(Department, payload.department_id)
    if not dept or not dept.is_active:
        raise HTTPException(status_code=400, detail="Selected medical department does not exist.")

    user = User(
        email=email,
        mobile=mobile,
        password_hash=hash_password(payload.password),
        role="doctor",
        full_name=sanitize_text(payload.full_name) or payload.full_name,
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    db.flush()

    doctor_code = next_doctor_code(db)
    doctor = Doctor(
        user_id=user.id,
        department_id=dept.id,
        doctor_code=doctor_code,
        qualification=sanitize_text(payload.qualification) or payload.qualification,
        experience_years=payload.experience_years,
        consultation_fee=payload.consultation_fee,
        hospital_location=sanitize_text(payload.hospital_location) or "MediConnect Main Hospital, Block A",
        bio=sanitize_text(payload.bio),
        license_number=sanitize_text(payload.license_number),
        availability_status="Unavailable",
        is_approved=False,  # Requires Hospital Administrator verification & approval
    )
    db.add(doctor)
    db.flush()

    notify_admins(
        db,
        title="New Doctor Registration Pending Approval",
        message=f"Dr. {user.full_name} ({dept.name}, License: {payload.license_number}) requested portal access.",
        notification_type="doctor_approval",
        related_entity="doctor",
        related_entity_id=doctor.id,
    )
    db.commit()

    log_audit(
        db,
        action="DOCTOR_REGISTRATION_REQUESTED",
        entity_type="doctor",
        entity_id=doctor.id,
        user_id=user.id,
        user_role=user.role,
        details=f"Doctor {doctor_code} pending admin approval",
        ip_address=get_client_ip(request),
    )

    return {
        "doctor_id": doctor.id,
        "doctor_code": doctor_code,
        "is_approved": False,
        "message": "Doctor registration submitted. Your account will be active once verified and approved by the hospital administrator.",
    }


def _portal_login(expected_role: str, payload: LoginRequest, request: Request, response: Response, db: Session):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if user.role != expected_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This login portal is restricted to {expected_role}s. Please use the appropriate portal login page.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact the hospital administrator.",
        )

    if expected_role == "doctor":
        doc = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if not doc or not doc.is_approved:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your doctor account is awaiting administrator verification and approval.",
            )

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(user.id, user.role, user.email)
    _set_auth_cookie(response, token)

    log_audit(
        db,
        action=f"{expected_role.upper()}_LOGIN",
        entity_type="user",
        entity_id=user.id,
        user_id=user.id,
        user_role=user.role,
        details=f"Logged in via {expected_role} portal",
        ip_address=get_client_ip(request),
    )

    return TokenResponse(access_token=token, user=_build_user_summary(user, db))


@router.post("/login/patient", response_model=TokenResponse)
def login_patient(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    return _portal_login("patient", payload, request, response, db)


@router.post("/login/doctor", response_model=TokenResponse)
def login_doctor(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    return _portal_login("doctor", payload, request, response, db)


@router.post("/login/admin", response_model=TokenResponse)
def login_admin(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    return _portal_login("admin", payload, request, response, db)


@router.post("/verify")
def verify_account(payload: VerifyAccountRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        raise HTTPException(status_code=404, detail="Account not found.")
    if user.is_verified:
        return {"message": "Account is already verified.", "is_verified": True}
    if not user.verification_code or user.verification_code != payload.verification_code.strip():
        raise HTTPException(status_code=400, detail="Invalid verification code.")
    user.is_verified = True
    user.verification_code = None
    db.commit()
    return {"message": "Email/mobile verified successfully!", "is_verified": True}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user:
        # Don't leak whether account exists
        return {"message": "If an account exists for that email, a password reset code has been sent."}
    token = secrets.token_hex(4).upper()
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
    notify_user(
        db,
        user.id,
        title="Password Reset Code",
        message=f"Use reset code {token} within 30 minutes to reset your MediConnect password.",
        notification_type="security",
    )
    db.commit()
    return {
        "message": "If an account exists for that email, a password reset code has been sent.",
        "reset_token_demo": token,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not user.reset_token or user.reset_token != payload.reset_token.strip().upper():
        raise HTTPException(status_code=400, detail="Invalid reset code.")
    if user.reset_token_expires:
        expires = user.reset_token_expires
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires < datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="Reset code has expired.")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    log_audit(
        db,
        action="PASSWORD_RESET",
        entity_type="user",
        entity_id=user.id,
        user_id=user.id,
        user_role=user.role,
        ip_address=get_client_ip(request),
    )
    return {"message": "Password reset successful. You may now log in with your new password."}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie("mediconnect_token")
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _build_user_summary(current_user, db)
