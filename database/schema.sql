-- ============================================================================
-- MediConnect - Smart Hospital Appointment Booking & Doctor Management System
-- PostgreSQL 16 Database Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. USERS (Central authentication & RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                  SERIAL PRIMARY KEY,
    email               VARCHAR(255) NOT NULL UNIQUE,
    mobile              VARCHAR(20)  NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,
    role                VARCHAR(20)  NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
    full_name           VARCHAR(150) NOT NULL,
    is_active           BOOLEAN      NOT NULL DEFAULT TRUE,
    is_verified         BOOLEAN      NOT NULL DEFAULT FALSE,
    verification_code   VARCHAR(16),
    reset_token         VARCHAR(128),
    reset_token_expires TIMESTAMP WITH TIME ZONE,
    last_login_at       TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ----------------------------------------------------------------------------
-- HOSPITALS (Hospital Branches)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hospitals (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(180) NOT NULL UNIQUE,
    slug       VARCHAR(180) NOT NULL UNIQUE,
    city       VARCHAR(100) NOT NULL DEFAULT 'Bengaluru',
    address    TEXT         NOT NULL,
    phone      VARCHAR(30),
    email      VARCHAR(255),
    is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. DEPARTMENTS (13 Core Medical Specialties)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(120) NOT NULL UNIQUE,
    slug            VARCHAR(120) NOT NULL UNIQUE,
    icon            VARCHAR(60)  NOT NULL DEFAULT 'Stethoscope',
    description     TEXT         NOT NULL,
    common_symptoms TEXT,
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    display_order   INTEGER      NOT NULL DEFAULT 0,
    created_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. PATIENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER     NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    patient_code  VARCHAR(32) NOT NULL UNIQUE, -- e.g. PAT20260001
    full_name     VARCHAR(150) NOT NULL DEFAULT '',
    date_of_birth DATE        NOT NULL,
    gender        VARCHAR(20) NOT NULL CHECK (gender IN ('Male', 'Female', 'Other', 'Prefer not to say')),
    blood_group   VARCHAR(10),
    address       TEXT        NOT NULL,
    emergency_contact VARCHAR(100),
    allergies     TEXT,
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_code ON patients(patient_code);

-- ----------------------------------------------------------------------------
-- 4. DOCTORS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctors (
    id                       SERIAL PRIMARY KEY,
    user_id                  INTEGER        NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    department_id            INTEGER        NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    doctor_code              VARCHAR(32)    NOT NULL UNIQUE, -- e.g. DOC20260001
    qualification            VARCHAR(200)   NOT NULL,
    experience_years         INTEGER        NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    consultation_fee         NUMERIC(10, 2) NOT NULL DEFAULT 500.00 CHECK (consultation_fee >= 0),
    avg_consultation_minutes INTEGER        NOT NULL DEFAULT 10 CHECK (avg_consultation_minutes BETWEEN 5 AND 120),
    hospital_name            VARCHAR(180)   NOT NULL DEFAULT 'MediConnect Indiranagar Hospital',
    hospital_location        VARCHAR(255)   NOT NULL DEFAULT 'MediConnect Main Hospital, Block A',
    bio                      TEXT,
    photo_url                VARCHAR(500),
    license_number           VARCHAR(80),
    availability_status      VARCHAR(30)    NOT NULL DEFAULT 'Available'
        CHECK (availability_status IN ('Available', 'Busy', 'On Leave', 'Unavailable')),
    is_approved              BOOLEAN        NOT NULL DEFAULT FALSE,
    rating_avg               NUMERIC(3, 2)  NOT NULL DEFAULT 0.00,
    rating_count             INTEGER        NOT NULL DEFAULT 0,
    created_at               TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_doctors_department ON doctors(department_id);
CREATE INDEX IF NOT EXISTS idx_doctors_approved ON doctors(is_approved);

-- ----------------------------------------------------------------------------
-- 5. DOCTOR_AVAILABILITY (Recurring Weekly Schedules)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_availability (
    id                  SERIAL PRIMARY KEY,
    doctor_id           INTEGER     NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    day_of_week         SMALLINT    NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Mon .. 6=Sun
    start_time          VARCHAR(5)  NOT NULL, -- HH:MM
    end_time            VARCHAR(5)  NOT NULL, -- HH:MM
    slot_duration_mins  INTEGER     NOT NULL DEFAULT 15 CHECK (slot_duration_mins BETWEEN 5 AND 120),
    max_patients        INTEGER     NOT NULL DEFAULT 20 CHECK (max_patients >= 1),
    is_active           BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_doctor_day_window UNIQUE (doctor_id, day_of_week, start_time, end_time)
);

-- ----------------------------------------------------------------------------
-- 6. APPOINTMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
    id                      SERIAL PRIMARY KEY,
    registration_number     VARCHAR(32)  NOT NULL UNIQUE, -- e.g. MED20260001
    patient_id              INTEGER      NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    doctor_id               INTEGER      NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    department_id           INTEGER      NOT NULL REFERENCES departments(id) ON DELETE RESTRICT,
    hospital_name           VARCHAR(180) NOT NULL DEFAULT 'MediConnect Indiranagar Hospital',
    symptom_description     TEXT         NOT NULL,
    appointment_date        DATE         NOT NULL,
    time_slot               VARCHAR(10)  NOT NULL, -- HH:MM
    estimated_reporting_time VARCHAR(10),
    estimated_consultation_time VARCHAR(10),
    status                  VARCHAR(30)  NOT NULL DEFAULT 'Confirmed'
        CHECK (status IN ('Pending', 'Confirmed', 'Arrived', 'In Consultation', 'Completed', 'Cancelled', 'Rescheduled', 'No Show')),
    consultation_notes      TEXT,
    follow_up_date          DATE,
    follow_up_notes         TEXT,
    cancellation_reason     TEXT,
    parent_appointment_id   INTEGER      REFERENCES appointments(id) ON DELETE SET NULL,
    booking_date            TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Critical invariant: prevent double booking the same doctor + date + time slot for active bookings
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_doctor_slot
    ON appointments(doctor_id, appointment_date, time_slot)
    WHERE status NOT IN ('Cancelled');

CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_department ON appointments(department_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

-- ----------------------------------------------------------------------------
-- 7. APPOINTMENT_QUEUE (Digital Token & Live Queue Management)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointment_queue (
    id                  SERIAL PRIMARY KEY,
    appointment_id      INTEGER     NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    doctor_id           INTEGER     NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    queue_date          DATE        NOT NULL,
    token_number        INTEGER     NOT NULL CHECK (token_number >= 1),
    queue_status        VARCHAR(20) NOT NULL DEFAULT 'Waiting'
        CHECK (queue_status IN ('Waiting', 'Arrived', 'In Consultation', 'Completed', 'Cancelled', 'Skipped')),
    estimated_wait_mins INTEGER     NOT NULL DEFAULT 0,
    arrived_at          TIMESTAMP WITH TIME ZONE,
    called_at           TIMESTAMP WITH TIME ZONE,
    completed_at        TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_doctor_date_token UNIQUE (doctor_id, queue_date, token_number)
);

CREATE INDEX IF NOT EXISTS idx_queue_doctor_date ON appointment_queue(doctor_id, queue_date);

-- ----------------------------------------------------------------------------
-- 8. MEDICAL_RECORDS (Uploaded Patient Reports & Prior Prescriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS medical_records (
    id             SERIAL PRIMARY KEY,
    patient_id     INTEGER      NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    appointment_id INTEGER      REFERENCES appointments(id) ON DELETE SET NULL,
    uploaded_by_id INTEGER      NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    title          VARCHAR(200) NOT NULL,
    record_type    VARCHAR(50)  NOT NULL DEFAULT 'Lab Report',
    file_name      VARCHAR(255) NOT NULL,
    stored_path    VARCHAR(500) NOT NULL,
    mime_type      VARCHAR(120) NOT NULL,
    file_size      INTEGER      NOT NULL,
    description    TEXT,
    uploaded_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_records_patient ON medical_records(patient_id);
CREATE INDEX IF NOT EXISTS idx_records_appointment ON medical_records(appointment_id);

-- ----------------------------------------------------------------------------
-- 9. PRESCRIPTIONS (Doctor-Issued Digital Prescriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescriptions (
    id             SERIAL PRIMARY KEY,
    appointment_id INTEGER      NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id     INTEGER      NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    doctor_id      INTEGER      NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    diagnosis      VARCHAR(255),
    medications_json TEXT       NOT NULL, -- JSON array of {name, dosage, frequency, duration, instructions}
    advice         TEXT,
    follow_up_date DATE,
    file_name      VARCHAR(255),
    stored_path    VARCHAR(500),
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_doctor ON prescriptions(doctor_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_appointment ON prescriptions(appointment_id);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id                 SERIAL PRIMARY KEY,
    user_id            INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title              VARCHAR(180) NOT NULL,
    message            TEXT         NOT NULL,
    notification_type  VARCHAR(40)  NOT NULL DEFAULT 'info',
    channel            VARCHAR(20)  NOT NULL DEFAULT 'in_app', -- in_app, email, sms
    is_read            BOOLEAN      NOT NULL DEFAULT FALSE,
    related_entity     VARCHAR(40),
    related_entity_id  INTEGER,
    created_at         TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

-- ----------------------------------------------------------------------------
-- 11. PAYMENTS (Razorpay / Online Consultation Payments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    id                  SERIAL PRIMARY KEY,
    appointment_id      INTEGER        NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id          INTEGER        NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    amount              NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency            VARCHAR(10)    NOT NULL DEFAULT 'INR',
    provider            VARCHAR(30)    NOT NULL DEFAULT 'razorpay',
    provider_order_id   VARCHAR(120),
    provider_payment_id VARCHAR(120),
    provider_signature  VARCHAR(255),
    status              VARCHAR(30)    NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'Paid', 'Failed', 'Refunded', 'Pay at Hospital')),
    paid_at             TIMESTAMP WITH TIME ZONE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_appointment ON payments(appointment_id);

-- ----------------------------------------------------------------------------
-- 12. AUDIT_LOGS (Sensitive Data Access & Security Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
    user_role   VARCHAR(20),
    action      VARCHAR(100) NOT NULL,
    entity_type VARCHAR(60)  NOT NULL,
    entity_id   VARCHAR(60),
    details     TEXT,
    ip_address  VARCHAR(60),
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);

-- ----------------------------------------------------------------------------
-- Supporting Tables for Feedback, Contact Form & System Settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patient_feedback (
    id             SERIAL PRIMARY KEY,
    appointment_id INTEGER  NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    patient_id     INTEGER  NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id      INTEGER  NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    rating         SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment        TEXT,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_messages (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(150) NOT NULL,
    email      VARCHAR(255) NOT NULL,
    phone      VARCHAR(20),
    subject    VARCHAR(200) NOT NULL,
    message    TEXT         NOT NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'Open',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
    id           SERIAL PRIMARY KEY,
    setting_key  VARCHAR(100) NOT NULL UNIQUE,
    setting_val  TEXT         NOT NULL,
    description  VARCHAR(255),
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
