from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# ---------------------------------------------------------------------------
# Auth & User Schemas
# ---------------------------------------------------------------------------
class PatientRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile: str = Field(..., min_length=8, max_length=20)
    date_of_birth: date
    gender: str = Field(..., pattern="^(Male|Female|Other|Prefer not to say)$")
    blood_group: Optional[str] = Field(None, max_length=10)
    address: str = Field(..., min_length=5, max_length=500)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Passwords do not match.")
        return v

    @field_validator("date_of_birth")
    @classmethod
    def dob_in_past(cls, v: date) -> date:
        if v >= date.today():
            raise ValueError("Date of birth must be in the past.")
        return v


class DoctorRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile: str = Field(..., min_length=8, max_length=20)
    department_id: int
    qualification: str = Field(..., min_length=2, max_length=200)
    experience_years: int = Field(..., ge=0, le=70)
    consultation_fee: float = Field(..., ge=0, le=50000)
    license_number: str = Field(..., min_length=3, max_length=80)
    hospital_location: Optional[str] = "MediConnect Main Hospital, Block A"
    bio: Optional[str] = None
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Passwords do not match.")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class VerifyAccountRequest(BaseModel):
    email: EmailStr
    verification_code: str = Field(..., min_length=4, max_length=16)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_token: str
    new_password: str = Field(..., min_length=8, max_length=128)


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    mobile: str
    role: str
    full_name: str
    is_active: bool
    is_verified: bool
    patient_id: Optional[int] = None
    patient_code: Optional[str] = None
    doctor_id: Optional[int] = None
    doctor_code: Optional[str] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    is_approved: Optional[bool] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


# ---------------------------------------------------------------------------
# Patient Schemas
# ---------------------------------------------------------------------------
class PatientProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile: Optional[str] = Field(None, min_length=8, max_length=20)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(None, pattern="^(Male|Female|Other|Prefer not to say)$")
    blood_group: Optional[str] = Field(None, max_length=10)
    address: Optional[str] = Field(None, min_length=5, max_length=500)
    emergency_contact: Optional[str] = Field(None, max_length=100)
    allergies: Optional[str] = Field(None, max_length=500)


# ---------------------------------------------------------------------------
# Department Schemas
# ---------------------------------------------------------------------------
class DepartmentCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    slug: Optional[str] = None
    icon: str = "Stethoscope"
    description: str = Field(..., min_length=5)
    common_symptoms: Optional[str] = None
    is_active: bool = True
    display_order: int = 0


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    icon: Optional[str] = None
    description: Optional[str] = None
    common_symptoms: Optional[str] = None
    is_active: Optional[bool] = None
    display_order: Optional[int] = None


# ---------------------------------------------------------------------------
# Doctor & Availability Schemas
# ---------------------------------------------------------------------------
class AvailabilityWindowIn(BaseModel):
    day_of_week: int = Field(..., ge=0, le=6)
    start_time: str = Field(..., pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$")
    end_time: str = Field(..., pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$")
    slot_duration_mins: int = Field(15, ge=5, le=120)
    max_patients: int = Field(20, ge=1, le=200)
    is_active: bool = True


class DoctorProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    mobile: Optional[str] = Field(None, min_length=8, max_length=20)
    qualification: Optional[str] = None
    experience_years: Optional[int] = Field(None, ge=0, le=70)
    consultation_fee: Optional[float] = Field(None, ge=0)
    avg_consultation_minutes: Optional[int] = Field(None, ge=5, le=120)
    hospital_name: Optional[str] = None
    hospital_location: Optional[str] = None
    bio: Optional[str] = None
    availability_status: Optional[str] = Field(None, pattern="^(Available|Busy|On Leave|Unavailable)$")


class AdminDoctorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    mobile: str = Field(..., min_length=8, max_length=20)
    password: str = Field(..., min_length=8, max_length=128)
    department_id: int
    qualification: str = Field(..., min_length=2, max_length=200)
    experience_years: int = Field(0, ge=0, le=70)
    consultation_fee: float = Field(500, ge=0)
    avg_consultation_minutes: int = Field(10, ge=5, le=120)
    hospital_name: str = "MediConnect Indiranagar Hospital"
    hospital_location: str = "MediConnect Main Hospital, Block A"
    bio: Optional[str] = None
    photo_url: Optional[str] = None
    license_number: Optional[str] = None
    availability_status: str = "Available"
    is_approved: bool = True


class AdminDoctorUpdate(BaseModel):
    full_name: Optional[str] = None
    mobile: Optional[str] = None
    department_id: Optional[int] = None
    qualification: Optional[str] = None
    experience_years: Optional[int] = Field(None, ge=0, le=70)
    consultation_fee: Optional[float] = Field(None, ge=0)
    avg_consultation_minutes: Optional[int] = Field(None, ge=5, le=120)
    hospital_name: Optional[str] = None
    hospital_location: Optional[str] = None
    bio: Optional[str] = None
    photo_url: Optional[str] = None
    license_number: Optional[str] = None
    availability_status: Optional[str] = Field(None, pattern="^(Available|Busy|On Leave|Unavailable)$")
    is_approved: Optional[bool] = None
    is_active: Optional[bool] = None


# ---------------------------------------------------------------------------
# Appointment, Queue, Payment & Feedback Schemas
# ---------------------------------------------------------------------------
class AppointmentCreateRequest(BaseModel):
    doctor_id: int
    department_id: int
    hospital_name: Optional[str] = None
    symptom_description: str = Field(..., min_length=5, max_length=2000)
    appointment_date: date
    time_slot: str = Field(..., pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$")
    payment_method: str = Field("pay_at_hospital", pattern="^(razorpay|pay_at_hospital)$")
    parent_appointment_id: Optional[int] = None


class AppointmentCancelRequest(BaseModel):
    reason: Optional[str] = Field("Cancelled by user", max_length=500)


class AppointmentRescheduleRequest(BaseModel):
    new_date: date
    new_time_slot: str = Field(..., pattern="^([01][0-9]|2[0-3]):[0-5][0-9]$")
    reason: Optional[str] = Field(None, max_length=500)


class ConsultationUpdateRequest(BaseModel):
    status: Optional[str] = Field(
        None,
        pattern="^(Confirmed|Arrived|In Consultation|Completed|Cancelled|No Show)$",
    )
    consultation_notes: Optional[str] = Field(None, max_length=4000)
    follow_up_date: Optional[date] = None
    follow_up_notes: Optional[str] = Field(None, max_length=1000)


class MedicationItem(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=100)
    duration: str = Field(..., min_length=1, max_length=100)
    instructions: Optional[str] = Field("", max_length=250)


class PrescriptionCreateRequest(BaseModel):
    appointment_id: int
    diagnosis: Optional[str] = Field(None, max_length=255)
    medications: List[MedicationItem] = Field(..., min_length=1)
    advice: Optional[str] = Field(None, max_length=2000)
    follow_up_date: Optional[date] = None


class FeedbackCreateRequest(BaseModel):
    appointment_id: int
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = Field(None, max_length=1000)


class PaymentOrderRequest(BaseModel):
    appointment_id: int


class PaymentVerifyRequest(BaseModel):
    payment_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class ContactMessageRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(None, max_length=20)
    subject: str = Field(..., min_length=3, max_length=200)
    message: str = Field(..., min_length=10, max_length=2000)


class SystemSettingUpdate(BaseModel):
    settings: dict[str, Any]
