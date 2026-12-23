-- ============================================================================
-- MediConnect - Smart Hospital Appointment Booking & Doctor Management System
-- MySQL / MariaDB Database Schema & Sample Data for XAMPP (phpMyAdmin)
-- Compatible with: MariaDB 10.4+ (XAMPP) & MySQL 8.0+
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `mediconnect`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `mediconnect`;

-- ----------------------------------------------------------------------------
-- 1. USERS (Central Authentication & RBAC)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `patient_feedback`;
DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `prescriptions`;
DROP TABLE IF EXISTS `medical_records`;
DROP TABLE IF EXISTS `appointment_queue`;
DROP TABLE IF EXISTS `appointments`;
DROP TABLE IF EXISTS `doctor_availability`;
DROP TABLE IF EXISTS `doctors`;
DROP TABLE IF EXISTS `patients`;
DROP TABLE IF EXISTS `departments`;
DROP TABLE IF EXISTS `contact_messages`;
DROP TABLE IF EXISTS `system_settings`;
DROP TABLE IF EXISTS `hospitals`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id`                  INT           NOT NULL AUTO_INCREMENT,
  `email`               VARCHAR(255)  NOT NULL,
  `mobile`              VARCHAR(20)   NOT NULL,
  `password_hash`       VARCHAR(255)  NOT NULL,
  `role`                ENUM('patient', 'doctor', 'admin') NOT NULL,
  `full_name`           VARCHAR(150)  NOT NULL,
  `is_active`           TINYINT(1)    NOT NULL DEFAULT 1,
  `is_verified`         TINYINT(1)    NOT NULL DEFAULT 0,
  `verification_code`   VARCHAR(16)   NULL,
  `reset_token`         VARCHAR(128)  NULL,
  `reset_token_expires` DATETIME      NULL,
  `last_login_at`       DATETIME      NULL,
  `created_at`          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_mobile` (`mobile`),
  KEY `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- HOSPITALS (Hospital Branches)
-- ----------------------------------------------------------------------------
CREATE TABLE `hospitals` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(180) NOT NULL,
  `slug`       VARCHAR(180) NOT NULL,
  `city`       VARCHAR(100) NOT NULL DEFAULT 'Bengaluru',
  `address`    TEXT         NOT NULL,
  `phone`      VARCHAR(30)  NULL,
  `email`      VARCHAR(255) NULL,
  `is_active`  TINYINT(1)   NOT NULL DEFAULT 1,
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_hospitals_name` (`name`),
  UNIQUE KEY `uq_hospitals_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. DEPARTMENTS (13 Core Medical Specialties)
-- ----------------------------------------------------------------------------
CREATE TABLE `departments` (
  `id`              INT          NOT NULL AUTO_INCREMENT,
  `name`            VARCHAR(120) NOT NULL,
  `slug`            VARCHAR(120) NOT NULL,
  `icon`            VARCHAR(60)  NOT NULL DEFAULT 'Stethoscope',
  `description`     TEXT         NOT NULL,
  `common_symptoms` TEXT         NULL,
  `is_active`       TINYINT(1)   NOT NULL DEFAULT 1,
  `display_order`   INT          NOT NULL DEFAULT 0,
  `created_at`      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_name` (`name`),
  UNIQUE KEY `uq_departments_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. PATIENTS
-- ----------------------------------------------------------------------------
CREATE TABLE `patients` (
  `id`                INT          NOT NULL AUTO_INCREMENT,
  `user_id`           INT          NOT NULL,
  `patient_code`      VARCHAR(32)  NOT NULL,
  `full_name`         VARCHAR(150) NOT NULL,
  `date_of_birth`     DATE         NOT NULL,
  `gender`            ENUM('Male', 'Female', 'Other', 'Prefer not to say') NOT NULL,
  `blood_group`       VARCHAR(10)  NULL,
  `address`           TEXT         NOT NULL,
  `emergency_contact` VARCHAR(100) NULL,
  `allergies`         TEXT         NULL,
  `created_at`        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_patients_user_id` (`user_id`),
  UNIQUE KEY `uq_patients_code` (`patient_code`),
  CONSTRAINT `fk_patients_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. DOCTORS
-- ----------------------------------------------------------------------------
CREATE TABLE `doctors` (
  `id`                       INT           NOT NULL AUTO_INCREMENT,
  `user_id`                  INT           NOT NULL,
  `department_id`            INT           NOT NULL,
  `doctor_code`              VARCHAR(32)   NOT NULL,
  `qualification`            VARCHAR(200)  NOT NULL,
  `experience_years`         INT           NOT NULL DEFAULT 0,
  `consultation_fee`         DECIMAL(10,2) NOT NULL DEFAULT 500.00,
  `avg_consultation_minutes` INT           NOT NULL DEFAULT 10,
  `hospital_name`            VARCHAR(180)  NOT NULL DEFAULT 'MediConnect Indiranagar Hospital',
  `hospital_location`        VARCHAR(255)  NOT NULL DEFAULT 'MediConnect Main Hospital, Block A',
  `bio`                      TEXT          NULL,
  `photo_url`                VARCHAR(500)  NULL,
  `license_number`           VARCHAR(80)   NULL,
  `availability_status`      ENUM('Available', 'Busy', 'On Leave', 'Unavailable') NOT NULL DEFAULT 'Available',
  `is_approved`              TINYINT(1)    NOT NULL DEFAULT 0,
  `rating_avg`               DECIMAL(3,2)  NOT NULL DEFAULT 0.00,
  `rating_count`             INT           NOT NULL DEFAULT 0,
  `created_at`               DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`               DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_doctors_user_id` (`user_id`),
  UNIQUE KEY `uq_doctors_code` (`doctor_code`),
  KEY `idx_doctors_department` (`department_id`),
  KEY `idx_doctors_approved` (`is_approved`),
  CONSTRAINT `fk_doctors_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_doctors_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. DOCTOR_AVAILABILITY (Recurring Weekly Schedules)
-- ----------------------------------------------------------------------------
CREATE TABLE `doctor_availability` (
  `id`                 INT        NOT NULL AUTO_INCREMENT,
  `doctor_id`          INT        NOT NULL,
  `day_of_week`        TINYINT    NOT NULL COMMENT '0=Monday .. 6=Sunday',
  `start_time`         VARCHAR(5) NOT NULL COMMENT 'HH:MM',
  `end_time`           VARCHAR(5) NOT NULL COMMENT 'HH:MM',
  `slot_duration_mins` INT        NOT NULL DEFAULT 15,
  `max_patients`       INT        NOT NULL DEFAULT 20,
  `is_active`          TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`         DATETIME   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_doctor_day_window` (`doctor_id`, `day_of_week`, `start_time`, `end_time`),
  KEY `idx_availability_doctor` (`doctor_id`),
  CONSTRAINT `fk_availability_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. APPOINTMENTS
-- Uses generated column active_slot_key to prevent double booking in MySQL/MariaDB
-- (NULL values for Cancelled appointments do not trigger unique collision)
-- ----------------------------------------------------------------------------
CREATE TABLE `appointments` (
  `id`                          INT         NOT NULL AUTO_INCREMENT,
  `registration_number`         VARCHAR(32) NOT NULL,
  `patient_id`                  INT         NOT NULL,
  `doctor_id`                   INT         NOT NULL,
  `department_id`               INT         NOT NULL,
  `hospital_name`               VARCHAR(180) NOT NULL DEFAULT 'MediConnect Indiranagar Hospital',
  `symptom_description`         TEXT        NOT NULL,
  `appointment_date`            DATE        NOT NULL,
  `time_slot`                   VARCHAR(10) NOT NULL,
  `estimated_reporting_time`    VARCHAR(10) NULL,
  `estimated_consultation_time` VARCHAR(10) NULL,
  `status`                      ENUM('Pending', 'Confirmed', 'Arrived', 'In Consultation', 'Completed', 'Cancelled', 'Rescheduled', 'No Show') NOT NULL DEFAULT 'Confirmed',
  `active_slot_key`             VARCHAR(64) GENERATED ALWAYS AS (
    IF(`status` = 'Cancelled', NULL, CONCAT(`doctor_id`, '_', `appointment_date`, '_', `time_slot`))
  ) STORED,
  `consultation_notes`          TEXT        NULL,
  `follow_up_date`              DATE        NULL,
  `follow_up_notes`             TEXT        NULL,
  `cancellation_reason`         TEXT        NULL,
  `parent_appointment_id`       INT         NULL,
  `booking_date`                DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`                  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_appointments_reg_no` (`registration_number`),
  UNIQUE KEY `uq_active_doctor_slot` (`active_slot_key`),
  KEY `idx_appointments_patient` (`patient_id`),
  KEY `idx_appointments_doctor_date` (`doctor_id`, `appointment_date`),
  KEY `idx_appointments_department` (`department_id`),
  KEY `idx_appointments_status` (`status`),
  CONSTRAINT `fk_appointments_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_appointments_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_appointments_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_appointments_parent` FOREIGN KEY (`parent_appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. APPOINTMENT_QUEUE (Digital Token & Live Queue Management)
-- ----------------------------------------------------------------------------
CREATE TABLE `appointment_queue` (
  `id`                  INT      NOT NULL AUTO_INCREMENT,
  `appointment_id`      INT      NOT NULL,
  `doctor_id`           INT      NOT NULL,
  `queue_date`          DATE     NOT NULL,
  `token_number`        INT      NOT NULL,
  `queue_status`        ENUM('Waiting', 'Arrived', 'In Consultation', 'Completed', 'Cancelled', 'Skipped') NOT NULL DEFAULT 'Waiting',
  `estimated_wait_mins` INT      NOT NULL DEFAULT 0,
  `arrived_at`          DATETIME NULL,
  `called_at`           DATETIME NULL,
  `completed_at`        DATETIME NULL,
  `created_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_queue_appointment` (`appointment_id`),
  UNIQUE KEY `uq_doctor_date_token` (`doctor_id`, `queue_date`, `token_number`),
  KEY `idx_queue_doctor_date` (`doctor_id`, `queue_date`),
  CONSTRAINT `fk_queue_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_queue_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. MEDICAL_RECORDS (Uploaded Patient Reports & Prior Prescriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE `medical_records` (
  `id`             INT          NOT NULL AUTO_INCREMENT,
  `patient_id`     INT          NOT NULL,
  `appointment_id` INT          NULL,
  `uploaded_by_id` INT          NOT NULL,
  `title`          VARCHAR(200) NOT NULL,
  `record_type`    VARCHAR(50)  NOT NULL DEFAULT 'Lab Report',
  `file_name`      VARCHAR(255) NOT NULL,
  `stored_path`    VARCHAR(500) NOT NULL,
  `mime_type`      VARCHAR(120) NOT NULL,
  `file_size`      INT          NOT NULL,
  `description`    TEXT         NULL,
  `uploaded_at`    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_records_patient` (`patient_id`),
  KEY `idx_records_appointment` (`appointment_id`),
  CONSTRAINT `fk_records_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_records_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_records_uploader` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. PRESCRIPTIONS (Doctor-Issued Digital Prescriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE `prescriptions` (
  `id`               INT          NOT NULL AUTO_INCREMENT,
  `appointment_id`   INT          NOT NULL,
  `patient_id`       INT          NOT NULL,
  `doctor_id`        INT          NOT NULL,
  `diagnosis`        VARCHAR(255) NULL,
  `medications_json` TEXT         NOT NULL,
  `advice`           TEXT         NULL,
  `follow_up_date`   DATE         NULL,
  `file_name`        VARCHAR(255) NULL,
  `stored_path`      VARCHAR(500) NULL,
  `created_at`       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_prescriptions_patient` (`patient_id`),
  KEY `idx_prescriptions_doctor` (`doctor_id`),
  KEY `idx_prescriptions_appointment` (`appointment_id`),
  CONSTRAINT `fk_prescriptions_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_prescriptions_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_prescriptions_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE `notifications` (
  `id`                INT          NOT NULL AUTO_INCREMENT,
  `user_id`           INT          NOT NULL,
  `title`             VARCHAR(180) NOT NULL,
  `message`           TEXT         NOT NULL,
  `notification_type` VARCHAR(40)  NOT NULL DEFAULT 'info',
  `channel`           VARCHAR(20)  NOT NULL DEFAULT 'in_app',
  `is_read`           TINYINT(1)   NOT NULL DEFAULT 0,
  `related_entity`    VARCHAR(40)  NULL,
  `related_entity_id` INT          NULL,
  `created_at`        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notifications_user_read` (`user_id`, `is_read`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. PAYMENTS (Razorpay / Online Consultation Payments)
-- ----------------------------------------------------------------------------
CREATE TABLE `payments` (
  `id`                  INT           NOT NULL AUTO_INCREMENT,
  `appointment_id`      INT           NOT NULL,
  `patient_id`          INT           NOT NULL,
  `amount`              DECIMAL(10,2) NOT NULL,
  `currency`            VARCHAR(10)   NOT NULL DEFAULT 'INR',
  `provider`            VARCHAR(30)   NOT NULL DEFAULT 'razorpay',
  `provider_order_id`   VARCHAR(120)  NULL,
  `provider_payment_id` VARCHAR(120)  NULL,
  `provider_signature`  VARCHAR(255)  NULL,
  `status`              ENUM('Pending', 'Paid', 'Failed', 'Refunded', 'Pay at Hospital') NOT NULL DEFAULT 'Pending',
  `paid_at`             DATETIME      NULL,
  `created_at`          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_payments_appointment` (`appointment_id`),
  CONSTRAINT `fk_payments_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_payments_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 12. AUDIT_LOGS (Security & Sensitive Data Access Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE `audit_logs` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `user_id`     INT          NULL,
  `user_role`   VARCHAR(20)  NULL,
  `action`      VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(60)  NOT NULL,
  `entity_id`   VARCHAR(60)  NULL,
  `details`     TEXT         NULL,
  `ip_address`  VARCHAR(60)  NULL,
  `created_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_logs_created` (`created_at`),
  KEY `idx_audit_logs_user` (`user_id`),
  CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- Supporting Tables: Feedback, Contact Messages & System Settings
-- ----------------------------------------------------------------------------
CREATE TABLE `patient_feedback` (
  `id`             INT      NOT NULL AUTO_INCREMENT,
  `appointment_id` INT      NOT NULL,
  `patient_id`     INT      NOT NULL,
  `doctor_id`      INT      NOT NULL,
  `rating`         TINYINT  NOT NULL,
  `comment`        TEXT     NULL,
  `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_feedback_appointment` (`appointment_id`),
  KEY `idx_feedback_doctor` (`doctor_id`),
  CONSTRAINT `fk_feedback_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_feedback_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_feedback_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `doctors` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `contact_messages` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(150) NOT NULL,
  `email`      VARCHAR(255) NOT NULL,
  `phone`      VARCHAR(20)  NULL,
  `subject`    VARCHAR(200) NOT NULL,
  `message`    TEXT         NOT NULL,
  `status`     VARCHAR(20)  NOT NULL DEFAULT 'Open',
  `created_at` DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `system_settings` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(100) NOT NULL,
  `setting_val` TEXT         NOT NULL,
  `description` VARCHAR(255) NULL,
  `updated_at`  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_system_settings_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SAMPLE / SEED DATA (Development & Testing)
-- Demo Passwords:
--   Admin   (admin@mediconnect.demo):       Admin@123
--   Doctors (*@mediconnect.demo):           Doctor@123
--   Patient (patient@mediconnect.demo):     Patient@123
-- ============================================================================

-- 3 Hospital Branches
INSERT INTO `hospitals` (`id`, `name`, `slug`, `city`, `address`, `phone`, `email`) VALUES
(1, 'MediConnect Indiranagar Hospital', 'mediconnect-indiranagar', 'Bengaluru', '108 Healthcare Boulevard, Indiranagar, Bengaluru 560038', '+91-80-4000-1234', 'indiranagar@mediconnect-hospital.example'),
(2, 'MediConnect Whitefield Hospital',  'mediconnect-whitefield',  'Bengaluru', '45 ITPL Main Road, Whitefield, Bengaluru 560066',          '+91-80-4000-2345', 'whitefield@mediconnect-hospital.example'),
(3, 'MediConnect Jayanagar Hospital',   'mediconnect-jayanagar',   'Bengaluru', '22 4th Block Main Road, Jayanagar, Bengaluru 560011',       '+91-80-4000-3456', 'jayanagar@mediconnect-hospital.example');

-- 13 Medical Departments
INSERT INTO `departments` (`id`, `name`, `slug`, `icon`, `description`, `common_symptoms`, `display_order`) VALUES
(1,  'Cardiology',       'cardiology',       'HeartPulse',     'Heart-related problems including chest discomfort, blood pressure, rhythm disorders, and cardiac wellness.', 'Chest pain, palpitations, shortness of breath, high blood pressure, dizziness', 1),
(2,  'Dermatology',      'dermatology',      'Sparkles',       'Skin, hair, and nail problems including rashes, acne, eczema, infections, and hair loss.', 'Skin rash, acne, itching, hair fall, allergies, discoloration', 2),
(3,  'Neurology',        'neurology',        'Brain',          'Brain, spine, and nervous system problems such as migraines, seizures, numbness, and memory concerns.', 'Frequent headaches, migraine, numbness, tingling, vertigo, tremors', 3),
(4,  'Orthopedics',      'orthopedics',      'Bone',           'Bone, joint, muscle, and spine problems including fractures, arthritis, and sports injuries.', 'Joint pain, knee stiffness, back pain, swelling, sprains, fractures', 4),
(5,  'Dentistry',        'dentistry',        'Smile',          'Teeth, gums, and oral health consultations including cavities, root canals, and preventive care.', 'Toothache, bleeding gums, sensitivity, jaw pain, wisdom tooth pain', 5),
(6,  'Ophthalmology',    'ophthalmology',    'Eye',            'Eye-related problems including blurred vision, eye infections, cataracts, and vision screening.', 'Blurred vision, red eyes, eye strain, watering, dry eyes', 6),
(7,  'ENT',              'ent',              'Ear',            'Ear, nose, and throat problems including sinusitis, tonsillitis, hearing issues, and voice concerns.', 'Sore throat, ear pain, sinus congestion, hearing loss, ringing in ears', 7),
(8,  'Gastroenterology', 'gastroenterology', 'Activity',       'Digestive system problems including acidity, abdominal pain, liver care, and bowel concerns.', 'Stomach pain, acid reflux, bloating, nausea, indigestion', 8),
(9,  'Pediatrics',       'pediatrics',       'Baby',           'Comprehensive child healthcare from newborns through adolescence, immunizations, and growth tracking.', 'Child fever, cough, vaccination, nutrition, growth milestones', 9),
(10, 'General Medicine', 'general-medicine', 'Stethoscope',    'General health consultations, fever, infections, routine checkups, and chronic illness management.', 'Fever, fatigue, body ache, cold and cough, diabetes follow-up', 10),
(11, 'Gynecology',       'gynecology',       'HeartHandshake', 'Women''s healthcare including reproductive health, prenatal guidance, PCOS, and preventive screenings.', 'Irregular cycles, pelvic discomfort, prenatal care, hormonal concerns', 11),
(12, 'Psychiatry',       'psychiatry',       'BrainCircuit',   'Confidential mental health consultations for stress, anxiety, sleep concerns, and emotional well-being.', 'Anxiety, low mood, insomnia, stress management, focus difficulties', 12),
(13, 'Pulmonology',      'pulmonology',      'Wind',           'Lung and respiratory problems including asthma, chronic cough, allergies, and sleep apnea.', 'Persistent cough, wheezing, asthma, breathing difficulty, snoring', 13);

-- Users (1 Admin + 14 Doctors + 1 Sample Patient)
INSERT INTO `users` (`id`, `email`, `mobile`, `password_hash`, `role`, `full_name`, `is_active`, `is_verified`) VALUES
(1,  'admin@mediconnect.demo',           '+919800000001', '$2b$12$dbv8cBL9IQwgb4EVOQoiRe.Ex77xr8/zCpMbWnJVX2MKw11ms23YG', 'admin',   'Hospital Administrator', 1, 1),
(2,  'arjun.mehta@mediconnect.demo',     '+919800001001', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Arjun Mehta',        1, 1),
(3,  'kavita.rao@mediconnect.demo',      '+919800001002', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Kavita Rao',         1, 1),
(4,  'sneha.kulkarni@mediconnect.demo',  '+919800001003', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Sneha Kulkarni',     1, 1),
(5,  'rohan.verma@mediconnect.demo',     '+919800001004', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Rohan Verma',        1, 1),
(6,  'vikram.nair@mediconnect.demo',     '+919800001005', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Vikram Nair',        1, 1),
(7,  'ananya.sen@mediconnect.demo',      '+919800001006', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Ananya Sen',         1, 1),
(8,  'sanjay.iyer@mediconnect.demo',     '+919800001007', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Sanjay Iyer',        1, 1),
(9,  'meera.joshi@mediconnect.demo',     '+919800001008', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Meera Joshi',        1, 1),
(10, 'rajesh.kapoor@mediconnect.demo',   '+919800001009', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Rajesh Kapoor',      1, 1),
(11, 'priya.menon@mediconnect.demo',     '+919800001010', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Priya Menon',        1, 1),
(12, 'aditya.sharma@mediconnect.demo',   '+919800001011', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Aditya Sharma',      1, 1),
(13, 'nandini.desai@mediconnect.demo',   '+919800001012', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Nandini Desai',      1, 1),
(14, 'farhan.siddiqui@mediconnect.demo', '+919800001013', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Farhan Siddiqui',    1, 1),
(15, 'deepika.pillai@mediconnect.demo',  '+919800001014', '$2b$12$qkqZcQfOnUfo0PHffy3iQeoIOUHx/JRz0t..xubMFC7x.57YWHjei', 'doctor',  'Dr. Deepika Pillai',     1, 1),
(16, 'patient@mediconnect.demo',         '+919800009001', '$2b$12$Krt3fVMF28ffzaf35bjyHuCtjcbI/A1ZmdpB7DjTOWxtcaGrD9BgK', 'patient', 'Aarav Sharma',           1, 1);

-- Doctors across all 13 Departments
INSERT INTO `doctors` (`id`, `user_id`, `department_id`, `doctor_code`, `qualification`, `experience_years`, `consultation_fee`, `avg_consultation_minutes`, `hospital_location`, `bio`, `license_number`, `availability_status`, `is_approved`, `rating_avg`, `rating_count`) VALUES
(1,  2,  1,  'DOC20260001', 'MD, DM (Cardiology)',               14, 900.00,  12, 'MediConnect Main Hospital, Block A, 3rd Floor', 'Senior Interventional Cardiologist specializing in preventive cardiology and arrhythmia care.', 'KMC-45001', 'Available', 1, 4.90, 42),
(2,  3,  1,  'DOC20260002', 'MBBS, DNB (Cardiology)',             9, 750.00,  10, 'MediConnect Main Hospital, Block A, 3rd Floor', 'Non-invasive cardiologist focused on echocardiography and hypertension management.', 'KMC-45002', 'Available', 1, 4.70, 28),
(3,  4,  2,  'DOC20260003', 'MD (Dermatology, Venereology)',     10, 650.00,  10, 'MediConnect Main Hospital, Block B, 2nd Floor', 'Clinical dermatologist specializing in eczema, acne care, and trichology.', 'KMC-45003', 'Available', 1, 4.80, 51),
(4,  5,  3,  'DOC20260004', 'MD, DM (Neurology)',                16, 1000.00, 15, 'MediConnect Main Hospital, Block A, 4th Floor', 'Neurologist experienced in migraine management, epilepsy, and movement disorders.', 'KMC-45004', 'Available', 1, 4.90, 36),
(5,  6,  4,  'DOC20260005', 'MS (Orthopedics), Fellowship Spine',12, 800.00,  12, 'MediConnect Main Hospital, Block C, 1st Floor', 'Orthopedic specialist focused on joint preservation, sports injuries, and spine health.', 'KMC-45005', 'Available', 1, 4.80, 39),
(6,  7,  5,  'DOC20260006', 'MDS (Conservative Dentistry)',       8, 500.00,  15, 'MediConnect Main Hospital, Block B, 1st Floor', 'Dental surgeon specializing in pain-free restorative dentistry and preventive oral care.', 'KMC-45006', 'Available', 1, 4.70, 33),
(7,  8,  6,  'DOC20260007', 'MS (Ophthalmology)',                15, 650.00,  10, 'MediConnect Main Hospital, Block C, 2nd Floor', 'Eye specialist experienced in cataract evaluation, glaucoma, and corneal care.', 'KMC-45007', 'Available', 1, 4.80, 44),
(8,  9,  7,  'DOC20260008', 'MS (ENT)',                          11, 600.00,  10, 'MediConnect Main Hospital, Block B, 3rd Floor', 'ENT surgeon focusing on sinus care, pediatric ENT, and hearing restoration.', 'KMC-45008', 'Available', 1, 4.60, 25),
(9,  10, 8,  'DOC20260009', 'MD, DM (Gastroenterology)',         13, 850.00,  12, 'MediConnect Main Hospital, Block A, 2nd Floor', 'Gastroenterologist specializing in liver health, acid reflux, and digestive wellness.', 'KMC-45009', 'Available', 1, 4.80, 31),
(10, 11, 9,  'DOC20260010', 'MD (Pediatrics)',                   10, 600.00,  10, 'MediConnect Main Hospital, Block D, Ground Floor', 'Pediatrician dedicated to newborn care, immunizations, and adolescent health.', 'KMC-45010', 'Available', 1, 4.90, 64),
(11, 12, 10, 'DOC20260011', 'MD (Internal Medicine)',            12, 500.00,  10, 'MediConnect Main Hospital, Block A, Ground Floor', 'Internal medicine physician handling acute illness, diabetes, and preventive health.', 'KMC-45011', 'Available', 1, 4.80, 72),
(12, 13, 11, 'DOC20260012', 'MS (OBG)',                          14, 750.00,  12, 'MediConnect Main Hospital, Block D, 2nd Floor', 'Women''s health specialist offering compassionate prenatal, PCOS, and gynecological care.', 'KMC-45012', 'Available', 1, 4.90, 57),
(13, 14, 12, 'DOC20260013', 'MD (Psychiatry)',                    9, 850.00,  20, 'MediConnect Main Hospital, Block C, 3rd Floor', 'Psychiatrist specializing in anxiety, mood wellness, stress recovery, and sleep health.', 'KMC-45013', 'Available', 1, 4.80, 29),
(14, 15, 13, 'DOC20260014', 'MD (Pulmonary Medicine)',           11, 750.00,  12, 'MediConnect Main Hospital, Block A, 5th Floor', 'Respiratory specialist managing asthma, chronic cough, and allergy-related lung care.', 'KMC-45014', 'Available', 1, 4.70, 23);

-- Distribute sample doctors across 3 hospital branches
UPDATE `doctors` SET `hospital_name` = 'MediConnect Whitefield Hospital' WHERE `doctor_code` IN ('DOC20260002', 'DOC20260003', 'DOC20260006', 'DOC20260007', 'DOC20260008');
UPDATE `doctors` SET `hospital_name` = 'MediConnect Jayanagar Hospital'  WHERE `doctor_code` IN ('DOC20260010', 'DOC20260012', 'DOC20260013');
UPDATE `doctors` SET `hospital_location` = CONCAT(`hospital_name`, ', ', SUBSTRING_INDEX(`hospital_location`, ', ', -2));

-- Weekly Doctor Availability (Mon–Sat morning & afternoon slots; Sun added for General Medicine)
INSERT INTO `doctor_availability` (`doctor_id`, `day_of_week`, `start_time`, `end_time`, `slot_duration_mins`, `max_patients`, `is_active`) VALUES
(1, 0, '09:00', '13:00', 15, 16, 1), (1, 0, '15:00', '19:00', 15, 16, 1),
(1, 1, '09:00', '13:00', 15, 16, 1), (1, 1, '15:00', '19:00', 15, 16, 1),
(1, 2, '09:00', '13:00', 15, 16, 1), (1, 2, '15:00', '19:00', 15, 16, 1),
(1, 3, '09:00', '13:00', 15, 16, 1), (1, 3, '15:00', '19:00', 15, 16, 1),
(1, 4, '09:00', '13:00', 15, 16, 1), (1, 4, '15:00', '19:00', 15, 16, 1),
(1, 5, '09:00', '13:00', 15, 16, 1), (1, 5, '15:00', '19:00', 15, 16, 1),
(2, 0, '09:00', '13:00', 15, 16, 1), (2, 1, '09:00', '13:00', 15, 16, 1), (2, 2, '09:00', '13:00', 15, 16, 1), (2, 3, '09:00', '13:00', 15, 16, 1), (2, 4, '09:00', '13:00', 15, 16, 1), (2, 5, '09:00', '13:00', 15, 16, 1),
(3, 0, '09:00', '13:00', 15, 16, 1), (3, 1, '09:00', '13:00', 15, 16, 1), (3, 2, '09:00', '13:00', 15, 16, 1), (3, 3, '09:00', '13:00', 15, 16, 1), (3, 4, '09:00', '13:00', 15, 16, 1), (3, 5, '09:00', '13:00', 15, 16, 1),
(4, 0, '09:00', '13:00', 15, 16, 1), (4, 1, '09:00', '13:00', 15, 16, 1), (4, 2, '09:00', '13:00', 15, 16, 1), (4, 3, '09:00', '13:00', 15, 16, 1), (4, 4, '09:00', '13:00', 15, 16, 1), (4, 5, '09:00', '13:00', 15, 16, 1),
(5, 0, '09:00', '13:00', 15, 16, 1), (5, 1, '09:00', '13:00', 15, 16, 1), (5, 2, '09:00', '13:00', 15, 16, 1), (5, 3, '09:00', '13:00', 15, 16, 1), (5, 4, '09:00', '13:00', 15, 16, 1), (5, 5, '09:00', '13:00', 15, 16, 1),
(6, 0, '09:00', '13:00', 15, 16, 1), (6, 1, '09:00', '13:00', 15, 16, 1), (6, 2, '09:00', '13:00', 15, 16, 1), (6, 3, '09:00', '13:00', 15, 16, 1), (6, 4, '09:00', '13:00', 15, 16, 1), (6, 5, '09:00', '13:00', 15, 16, 1),
(7, 0, '09:00', '13:00', 15, 16, 1), (7, 1, '09:00', '13:00', 15, 16, 1), (7, 2, '09:00', '13:00', 15, 16, 1), (7, 3, '09:00', '13:00', 15, 16, 1), (7, 4, '09:00', '13:00', 15, 16, 1), (7, 5, '09:00', '13:00', 15, 16, 1),
(8, 0, '09:00', '13:00', 15, 16, 1), (8, 1, '09:00', '13:00', 15, 16, 1), (8, 2, '09:00', '13:00', 15, 16, 1), (8, 3, '09:00', '13:00', 15, 16, 1), (8, 4, '09:00', '13:00', 15, 16, 1), (8, 5, '09:00', '13:00', 15, 16, 1),
(9, 0, '09:00', '13:00', 15, 16, 1), (9, 1, '09:00', '13:00', 15, 16, 1), (9, 2, '09:00', '13:00', 15, 16, 1), (9, 3, '09:00', '13:00', 15, 16, 1), (9, 4, '09:00', '13:00', 15, 16, 1), (9, 5, '09:00', '13:00', 15, 16, 1),
(10, 0, '09:00', '13:00', 15, 16, 1), (10, 1, '09:00', '13:00', 15, 16, 1), (10, 2, '09:00', '13:00', 15, 16, 1), (10, 3, '09:00', '13:00', 15, 16, 1), (10, 4, '09:00', '13:00', 15, 16, 1), (10, 5, '09:00', '13:00', 15, 16, 1),
(11, 0, '09:00', '13:00', 15, 16, 1), (11, 1, '09:00', '13:00', 15, 16, 1), (11, 2, '09:00', '13:00', 15, 16, 1), (11, 3, '09:00', '13:00', 15, 16, 1), (11, 4, '09:00', '13:00', 15, 16, 1), (11, 5, '09:00', '13:00', 15, 16, 1), (11, 6, '09:00', '13:00', 15, 16, 1),
(12, 0, '09:00', '13:00', 15, 16, 1), (12, 1, '09:00', '13:00', 15, 16, 1), (12, 2, '09:00', '13:00', 15, 16, 1), (12, 3, '09:00', '13:00', 15, 16, 1), (12, 4, '09:00', '13:00', 15, 16, 1), (12, 5, '09:00', '13:00', 15, 16, 1),
(13, 0, '09:00', '13:00', 15, 16, 1), (13, 1, '09:00', '13:00', 15, 16, 1), (13, 2, '09:00', '13:00', 15, 16, 1), (13, 3, '09:00', '13:00', 15, 16, 1), (13, 4, '09:00', '13:00', 15, 16, 1), (13, 5, '09:00', '13:00', 15, 16, 1),
(14, 0, '09:00', '13:00', 15, 16, 1), (14, 1, '09:00', '13:00', 15, 16, 1), (14, 2, '09:00', '13:00', 15, 16, 1), (14, 3, '09:00', '13:00', 15, 16, 1), (14, 4, '09:00', '13:00', 15, 16, 1), (14, 5, '09:00', '13:00', 15, 16, 1);

-- Sample Patient
INSERT INTO `patients` (`id`, `user_id`, `patient_code`, `full_name`, `date_of_birth`, `gender`, `blood_group`, `address`, `emergency_contact`, `allergies`) VALUES
(1, 16, 'PAT20260001', 'Aarav Sharma', '1996-05-14', 'Male', 'O+', '42 MG Road, Indiranagar, Bengaluru 560038', '+919800009099', 'None reported');

-- Sample Appointments (1 completed + 1 upcoming)
INSERT INTO `appointments` (`id`, `registration_number`, `patient_id`, `doctor_id`, `department_id`, `symptom_description`, `appointment_date`, `time_slot`, `estimated_reporting_time`, `estimated_consultation_time`, `status`, `consultation_notes`, `follow_up_date`) VALUES
(1, 'MED20260001', 1, 1, 1, 'Mild occasional palpitations after strenuous exercise and routine blood pressure check.', DATE_SUB(CURDATE(), INTERVAL 5 DAY), '10:00', '09:45', '10:00', 'Completed', 'ECG normal sinus rhythm. Advised hydration, stress management, and follow-up BP log.', DATE_ADD(CURDATE(), INTERVAL 14 DAY)),
(2, 'MED20260002', 1, 1, 1, 'Follow-up cardiac wellness review and sharing 1-week BP readings.', DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:30', '10:15', '10:30', 'Confirmed', NULL, NULL);

-- Appointment Queue Tokens
INSERT INTO `appointment_queue` (`id`, `appointment_id`, `doctor_id`, `queue_date`, `token_number`, `queue_status`, `estimated_wait_mins`) VALUES
(1, 1, 1, DATE_SUB(CURDATE(), INTERVAL 5 DAY), 1, 'Completed', 0),
(2, 2, 1, DATE_ADD(CURDATE(), INTERVAL 1 DAY), 1, 'Waiting', 0);

-- Payments
INSERT INTO `payments` (`id`, `appointment_id`, `patient_id`, `amount`, `currency`, `provider`, `provider_order_id`, `provider_payment_id`, `status`) VALUES
(1, 1, 1, 900.00, 'INR', 'razorpay', 'order_demo_seed01', 'pay_demo_seed01', 'Paid'),
(2, 2, 1, 900.00, 'INR', 'hospital_desk', NULL, NULL, 'Pay at Hospital');

-- Digital Prescription
INSERT INTO `prescriptions` (`id`, `appointment_id`, `patient_id`, `doctor_id`, `diagnosis`, `medications_json`, `advice`, `follow_up_date`) VALUES
(1, 1, 1, 1, 'Mild exertional palpitations - benign sinus rhythm',
  '[{"name":"Magnesium Glycinate 400mg","dosage":"1 tablet","frequency":"Once daily after dinner","duration":"14 days","instructions":"Take with warm water"},{"name":"Electrolyte Hydration Salts","dosage":"1 sachet in 1L water","frequency":"As needed after exercise","duration":"14 days","instructions":"Avoid excess caffeine"}]',
  'Monitor morning blood pressure for 2 weeks. Seek urgent care if severe chest pain occurs.',
  DATE_ADD(CURDATE(), INTERVAL 14 DAY));

-- Notification
INSERT INTO `notifications` (`id`, `user_id`, `title`, `message`, `notification_type`, `channel`, `is_read`, `related_entity`, `related_entity_id`) VALUES
(1, 16, 'Upcoming Appointment Reminder', 'Reminder: Appointment MED20260002 with Dr. Arjun Mehta is confirmed at 10:30.', 'reminder', 'in_app', 0, 'appointment', 2);

-- System Settings
INSERT INTO `system_settings` (`setting_key`, `setting_val`, `description`) VALUES
('hospital_name',          'MediConnect Multispecialty Hospital', 'Display name of hospital'),
('hospital_address',       '108 Healthcare Boulevard, Indiranagar, Bengaluru, Karnataka 560038', 'Main hospital address'),
('hospital_phone',         '+91-80-4000-1234', 'Hospital helpdesk phone'),
('hospital_email',         'care@mediconnect-hospital.example', 'Hospital support email'),
('default_slot_mins',      '15', 'Default appointment slot length in minutes'),
('max_booking_days_ahead', '30', 'Maximum advance booking window in days'),
('enable_online_payments', 'true', 'Enable Razorpay online consultation payments');

SET FOREIGN_KEY_CHECKS = 1;
