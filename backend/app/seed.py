from __future__ import annotations

import json
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from .config import settings
from .models import (
    Appointment,
    AppointmentQueue,
    Department,
    Doctor,
    DoctorAvailability,
    Hospital,
    Notification,
    Patient,
    Payment,
    Prescription,
    SystemSetting,
    User,
)
from .security import hash_password

DEPARTMENTS_SEED = [
    {
        "name": "Cardiology",
        "slug": "cardiology",
        "icon": "HeartPulse",
        "description": "Heart-related problems including chest discomfort, blood pressure, rhythm disorders, and cardiac wellness.",
        "common_symptoms": "Chest pain, palpitations, shortness of breath, high blood pressure, dizziness",
        "display_order": 1,
    },
    {
        "name": "Dermatology",
        "slug": "dermatology",
        "icon": "Sparkles",
        "description": "Skin, hair, and nail problems including rashes, acne, eczema, infections, and hair loss.",
        "common_symptoms": "Skin rash, acne, itching, hair fall, allergies, discoloration",
        "display_order": 2,
    },
    {
        "name": "Neurology",
        "slug": "neurology",
        "icon": "Brain",
        "description": "Brain, spine, and nervous system problems such as migraines, seizures, numbness, and memory concerns.",
        "common_symptoms": "Frequent headaches, migraine, numbness, tingling, vertigo, tremors",
        "display_order": 3,
    },
    {
        "name": "Orthopedics",
        "slug": "orthopedics",
        "icon": "Bone",
        "description": "Bone, joint, muscle, and spine problems including fractures, arthritis, and sports injuries.",
        "common_symptoms": "Joint pain, knee stiffness, back pain, swelling, sprains, fractures",
        "display_order": 4,
    },
    {
        "name": "Dentistry",
        "slug": "dentistry",
        "icon": "Smile",
        "description": "Teeth, gums, and oral health consultations including cavities, root canals, and preventive care.",
        "common_symptoms": "Toothache, bleeding gums, sensitivity, jaw pain, wisdom tooth pain",
        "display_order": 5,
    },
    {
        "name": "Ophthalmology",
        "slug": "ophthalmology",
        "icon": "Eye",
        "description": "Eye-related problems including blurred vision, eye infections, cataracts, and vision screening.",
        "common_symptoms": "Blurred vision, red eyes, eye strain, watering, dry eyes",
        "display_order": 6,
    },
    {
        "name": "ENT",
        "slug": "ent",
        "icon": "Ear",
        "description": "Ear, nose, and throat problems including sinusitis, tonsillitis, hearing issues, and voice concerns.",
        "common_symptoms": "Sore throat, ear pain, sinus congestion, hearing loss, ringing in ears",
        "display_order": 7,
    },
    {
        "name": "Gastroenterology",
        "slug": "gastroenterology",
        "icon": "Activity",
        "description": "Digestive system problems including acidity, abdominal pain, liver care, and bowel concerns.",
        "common_symptoms": "Stomach pain, acid reflux, bloating, nausea, indigestion",
        "display_order": 8,
    },
    {
        "name": "Pediatrics",
        "slug": "pediatrics",
        "icon": "Baby",
        "description": "Comprehensive child healthcare from newborns through adolescence, immunizations, and growth tracking.",
        "common_symptoms": "Child fever, cough, vaccination, nutrition, growth milestones",
        "display_order": 9,
    },
    {
        "name": "General Medicine",
        "slug": "general-medicine",
        "icon": "Stethoscope",
        "description": "General health consultations, fever, infections, routine checkups, and chronic illness management.",
        "common_symptoms": "Fever, fatigue, body ache, cold and cough, diabetes follow-up",
        "display_order": 10,
    },
    {
        "name": "Gynecology",
        "slug": "gynecology",
        "icon": "HeartHandshake",
        "description": "Women's healthcare including reproductive health, prenatal guidance, PCOS, and preventive screenings.",
        "common_symptoms": "Irregular cycles, pelvic discomfort, prenatal care, hormonal concerns",
        "display_order": 11,
    },
    {
        "name": "Psychiatry",
        "slug": "psychiatry",
        "icon": "BrainCircuit",
        "description": "Confidential mental health consultations for stress, anxiety, sleep concerns, and emotional well-being.",
        "common_symptoms": "Anxiety, low mood, insomnia, stress management, focus difficulties",
        "display_order": 12,
    },
    {
        "name": "Pulmonology",
        "slug": "pulmonology",
        "icon": "Wind",
        "description": "Lung and respiratory problems including asthma, chronic cough, allergies, and sleep apnea.",
        "common_symptoms": "Persistent cough, wheezing, asthma, breathing difficulty, snoring",
        "display_order": 13,
    },
]

# Sample doctors for development & testing across ALL 13 departments
DOCTORS_SEED = [
    ("Dr. Arjun Mehta", "arjun.mehta@mediconnect.demo", "+919800001001", "cardiology", "MD, DM (Cardiology)", 14, 900, 12, "Block A, 3rd Floor", 4.9, 42, "Senior Interventional Cardiologist specializing in preventive cardiology and arrhythmia care."),
    ("Dr. Kavita Rao", "kavita.rao@mediconnect.demo", "+919800001002", "cardiology", "MBBS, DNB (Cardiology)", 9, 750, 10, "Block A, 3rd Floor", 4.7, 28, "Non-invasive cardiologist focused on echocardiography and hypertension management."),
    ("Dr. Sneha Kulkarni", "sneha.kulkarni@mediconnect.demo", "+919800001003", "dermatology", "MD (Dermatology, Venereology)", 10, 650, 10, "Block B, 2nd Floor", 4.8, 51, "Clinical dermatologist specializing in eczema, acne care, and trichology."),
    ("Dr. Rohan Verma", "rohan.verma@mediconnect.demo", "+919800001004", "neurology", "MD, DM (Neurology)", 16, 1000, 15, "Block A, 4th Floor", 4.9, 36, "Neurologist experienced in migraine management, epilepsy, and movement disorders."),
    ("Dr. Vikram Nair", "vikram.nair@mediconnect.demo", "+919800001005", "orthopedics", "MS (Orthopedics), Fellowship Spine", 12, 800, 12, "Block C, 1st Floor", 4.8, 39, "Orthopedic specialist focused on joint preservation, sports injuries, and spine health."),
    ("Dr. Ananya Sen", "ananya.sen@mediconnect.demo", "+919800001006", "dentistry", "MDS (Conservative Dentistry)", 8, 500, 15, "Block B, 1st Floor", 4.7, 33, "Dental surgeon specializing in pain-free restorative dentistry and preventive oral care."),
    ("Dr. Sanjay Iyer", "sanjay.iyer@mediconnect.demo", "+919800001007", "ophthalmology", "MS (Ophthalmology)", 15, 650, 10, "Block C, 2nd Floor", 4.8, 44, "Eye specialist experienced in cataract evaluation, glaucoma, and corneal care."),
    ("Dr. Meera Joshi", "meera.joshi@mediconnect.demo", "+919800001008", "ent", "MS (ENT)", 11, 600, 10, "Block B, 3rd Floor", 4.6, 25, "ENT surgeon focusing on sinus care, pediatric ENT, and hearing restoration."),
    ("Dr. Rajesh Kapoor", "rajesh.kapoor@mediconnect.demo", "+919800001009", "gastroenterology", "MD, DM (Gastroenterology)", 13, 850, 12, "Block A, 2nd Floor", 4.8, 31, "Gastroenterologist specializing in liver health, acid reflux, and digestive wellness."),
    ("Dr. Priya Menon", "priya.menon@mediconnect.demo", "+919800001010", "pediatrics", "MD (Pediatrics)", 10, 600, 10, "Block D, Ground Floor", 4.9, 64, "Pediatrician dedicated to newborn care, immunizations, and adolescent health."),
    ("Dr. Aditya Sharma", "aditya.sharma@mediconnect.demo", "+919800001011", "general-medicine", "MD (Internal Medicine)", 12, 500, 10, "Block A, Ground Floor", 4.8, 72, "Internal medicine physician handling acute illness, diabetes, and preventive health."),
    ("Dr. Nandini Desai", "nandini.desai@mediconnect.demo", "+919800001012", "gynecology", "MS (OBG)", 14, 750, 12, "Block D, 2nd Floor", 4.9, 57, "Women's health specialist offering compassionate prenatal, PCOS, and gynecological care."),
    ("Dr. Farhan Siddiqui", "farhan.siddiqui@mediconnect.demo", "+919800001013", "psychiatry", "MD (Psychiatry)", 9, 850, 20, "Block C, 3rd Floor", 4.8, 29, "Psychiatrist specializing in anxiety, mood wellness, stress recovery, and sleep health."),
    ("Dr. Deepika Pillai", "deepika.pillai@mediconnect.demo", "+919800001014", "pulmonology", "MD (Pulmonary Medicine)", 11, 750, 12, "Block A, 5th Floor", 4.7, 23, "Respiratory specialist managing asthma, chronic cough, and allergy-related lung care."),
]


# Hospital branch assignments for development & testing
DOCTOR_HOSPITAL_MAP = {
    "arjun.mehta@mediconnect.demo": "MediConnect Indiranagar Hospital",
    "kavita.rao@mediconnect.demo": "MediConnect Whitefield Hospital",
    "sneha.kulkarni@mediconnect.demo": "MediConnect Whitefield Hospital",
    "rohan.verma@mediconnect.demo": "MediConnect Indiranagar Hospital",
    "vikram.nair@mediconnect.demo": "MediConnect Indiranagar Hospital",
    "ananya.sen@mediconnect.demo": "MediConnect Whitefield Hospital",
    "sanjay.iyer@mediconnect.demo": "MediConnect Whitefield Hospital",
    "meera.joshi@mediconnect.demo": "MediConnect Whitefield Hospital",
    "rajesh.kapoor@mediconnect.demo": "MediConnect Indiranagar Hospital",
    "priya.menon@mediconnect.demo": "MediConnect Jayanagar Hospital",
    "aditya.sharma@mediconnect.demo": "MediConnect Indiranagar Hospital",
    "nandini.desai@mediconnect.demo": "MediConnect Jayanagar Hospital",
    "farhan.siddiqui@mediconnect.demo": "MediConnect Jayanagar Hospital",
    "deepika.pillai@mediconnect.demo": "MediConnect Indiranagar Hospital",
}


HOSPITALS_SEED = [
    {
        "name": "MediConnect Indiranagar Hospital",
        "slug": "mediconnect-indiranagar",
        "city": "Bengaluru",
        "address": "108 Healthcare Boulevard, Indiranagar, Bengaluru 560038",
        "phone": "+91-80-4000-1234",
        "email": "indiranagar@mediconnect-hospital.example",
    },
    {
        "name": "MediConnect Whitefield Hospital",
        "slug": "mediconnect-whitefield",
        "city": "Bengaluru",
        "address": "45 ITPL Main Road, Whitefield, Bengaluru 560066",
        "phone": "+91-80-4000-2345",
        "email": "whitefield@mediconnect-hospital.example",
    },
    {
        "name": "MediConnect Jayanagar Hospital",
        "slug": "mediconnect-jayanagar",
        "city": "Bengaluru",
        "address": "22 4th Block Main Road, Jayanagar, Bengaluru 560011",
        "phone": "+91-80-4000-3456",
        "email": "jayanagar@mediconnect-hospital.example",
    },
]


def seed_database(db: Session) -> None:
    """Idempotent seed for development and testing."""
    # 0. Seed Hospital Branches
    for h_item in HOSPITALS_SEED:
        if not db.query(Hospital).filter(Hospital.slug == h_item["slug"]).first():
            db.add(Hospital(**h_item))
    db.flush()

    # 1. Seed 13 Departments
    dept_map: dict[str, Department] = {}
    for item in DEPARTMENTS_SEED:
        dept = db.query(Department).filter(Department.slug == item["slug"]).first()
        if not dept:
            dept = Department(**item)
            db.add(dept)
            db.flush()
        dept_map[item["slug"]] = dept

    # 2. Seed System Settings
    defaults = {
        "hospital_name": settings.HOSPITAL_NAME,
        "hospital_address": settings.HOSPITAL_ADDRESS,
        "hospital_phone": settings.HOSPITAL_PHONE,
        "hospital_email": settings.HOSPITAL_EMAIL,
        "default_slot_mins": "15",
        "max_booking_days_ahead": "30",
        "enable_online_payments": "true",
    }
    for k, v in defaults.items():
        if not db.query(SystemSetting).filter(SystemSetting.setting_key == k).first():
            db.add(SystemSetting(setting_key=k, setting_val=v))

    # 3. Seed Admin Account (dev/demo only)
    admin_email = "admin@mediconnect.demo"
    if not db.query(User).filter(User.email == admin_email).first():
        admin_user = User(
            email=admin_email,
            mobile="+919800000001",
            password_hash=hash_password("Admin@123"),
            role="admin",
            full_name="Hospital Administrator",
            is_active=True,
            is_verified=True,
        )
        db.add(admin_user)
        db.flush()

    # 4. Seed Verified Specialist Doctors across all 13 Departments
    first_doctor = None
    for idx, (name, email, mobile, slug, qual, exp, fee, avg_min, loc, rating, rcount, bio) in enumerate(
        DOCTORS_SEED, start=1
    ):
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            if idx == 1:
                first_doctor = existing.doctor
            continue
        user = User(
            email=email,
            mobile=mobile,
            password_hash=hash_password("Doctor@123"),
            role="doctor",
            full_name=name,
            is_active=True,
            is_verified=True,
        )
        db.add(user)
        db.flush()

        doc = Doctor(
            user_id=user.id,
            department_id=dept_map[slug].id,
            doctor_code=f"DOC2026{idx:04d}",
            qualification=qual,
            experience_years=exp,
            consultation_fee=Decimal(str(fee)),
            avg_consultation_minutes=avg_min,
            hospital_name=DOCTOR_HOSPITAL_MAP.get(email, "MediConnect Indiranagar Hospital"),
            hospital_location=f"{DOCTOR_HOSPITAL_MAP.get(email, 'MediConnect Indiranagar Hospital')}, {loc}",
            bio=bio,
            license_number=f"KMC-{45000 + idx}",
            availability_status="Available",
            is_approved=True,
            rating_avg=Decimal(str(rating)),
            rating_count=rcount,
        )
        db.add(doc)
        db.flush()

        # Weekly Mon-Sat morning & afternoon slots (plus Sunday for General Medicine)
        days = range(0, 7) if slug == "general-medicine" else range(0, 6)
        for day in days:
            db.add(
                DoctorAvailability(
                    doctor_id=doc.id,
                    day_of_week=day,
                    start_time="09:00",
                    end_time="13:00",
                    slot_duration_mins=15,
                    max_patients=16,
                    is_active=True,
                )
            )
            db.add(
                DoctorAvailability(
                    doctor_id=doc.id,
                    day_of_week=day,
                    start_time="15:00",
                    end_time="19:00",
                    slot_duration_mins=15,
                    max_patients=16,
                    is_active=True,
                )
            )
        if idx == 1:
            first_doctor = doc

    # 5. Seed Sample Patient + Demo Appointments (one completed w/ Rx, one upcoming today)
    pat_email = "patient@mediconnect.demo"
    if not db.query(User).filter(User.email == pat_email).first():
        pat_user = User(
            email=pat_email,
            mobile="+919800009001",
            password_hash=hash_password("Patient@123"),
            role="patient",
            full_name="Aarav Sharma",
            is_active=True,
            is_verified=True,
        )
        db.add(pat_user)
        db.flush()
        patient = Patient(
            user_id=pat_user.id,
            patient_code="PAT20260001",
            full_name=pat_user.full_name,
            date_of_birth=date(1996, 5, 14),
            gender="Male",
            blood_group="O+",
            address="42 MG Road, Indiranagar, Bengaluru 560038",
            emergency_contact="+919800009099",
            allergies="None reported",
        )
        db.add(patient)
        db.flush()

        if first_doctor:
            # Past completed appointment with prescription
            past_date = date.today() - timedelta(days=5)
            past_appt = Appointment(
                registration_number="MED20260001",
                patient_id=patient.id,
                doctor_id=first_doctor.id,
                department_id=first_doctor.department_id,
                symptom_description="Mild occasional palpitations after strenuous exercise and routine blood pressure check.",
                appointment_date=past_date,
                time_slot="10:00",
                estimated_reporting_time="09:45",
                estimated_consultation_time="10:00",
                status="Completed",
                consultation_notes="ECG normal sinus rhythm. Advised hydration, stress management, and follow-up BP log.",
                follow_up_date=date.today() + timedelta(days=14),
            )
            db.add(past_appt)
            db.flush()
            db.add(
                AppointmentQueue(
                    appointment_id=past_appt.id,
                    doctor_id=first_doctor.id,
                    queue_date=past_date,
                    token_number=1,
                    queue_status="Completed",
                    estimated_wait_mins=0,
                )
            )
            db.add(
                Payment(
                    appointment_id=past_appt.id,
                    patient_id=patient.id,
                    amount=first_doctor.consultation_fee,
                    currency="INR",
                    provider="razorpay",
                    provider_order_id="order_demo_seed01",
                    provider_payment_id="pay_demo_seed01",
                    status="Paid",
                )
            )
            db.add(
                Prescription(
                    appointment_id=past_appt.id,
                    patient_id=patient.id,
                    doctor_id=first_doctor.id,
                    diagnosis="Mild exertional palpitations - benign sinus rhythm",
                    medications_json=json.dumps(
                        [
                            {
                                "name": "Magnesium Glycinate 400mg",
                                "dosage": "1 tablet",
                                "frequency": "Once daily after dinner",
                                "duration": "14 days",
                                "instructions": "Take with warm water",
                            },
                            {
                                "name": "Electrolyte Hydration Salts",
                                "dosage": "1 sachet in 1L water",
                                "frequency": "As needed after exercise",
                                "duration": "14 days",
                                "instructions": "Avoid excess caffeine",
                            },
                        ]
                    ),
                    advice="Monitor morning blood pressure for 2 weeks. Seek urgent care if severe chest pain occurs.",
                    follow_up_date=date.today() + timedelta(days=14),
                )
            )

            # Upcoming confirmed appointment
            next_date = date.today() + timedelta(days=1)
            up_appt = Appointment(
                registration_number="MED20260002",
                patient_id=patient.id,
                doctor_id=first_doctor.id,
                department_id=first_doctor.department_id,
                symptom_description="Follow-up cardiac wellness review and sharing 1-week BP readings.",
                appointment_date=next_date,
                time_slot="10:30",
                estimated_reporting_time="10:15",
                estimated_consultation_time="10:30",
                status="Confirmed",
            )
            db.add(up_appt)
            db.flush()
            db.add(
                AppointmentQueue(
                    appointment_id=up_appt.id,
                    doctor_id=first_doctor.id,
                    queue_date=next_date,
                    token_number=1,
                    queue_status="Waiting",
                    estimated_wait_mins=0,
                )
            )
            db.add(
                Payment(
                    appointment_id=up_appt.id,
                    patient_id=patient.id,
                    amount=first_doctor.consultation_fee,
                    currency="INR",
                    provider="hospital_desk",
                    status="Pay at Hospital",
                )
            )
            db.add(
                Notification(
                    user_id=pat_user.id,
                    title="Upcoming Appointment Reminder",
                    message=f"Reminder: Appointment MED20260002 with {first_doctor.user.full_name} is scheduled for {next_date.isoformat()} at 10:30.",
                    notification_type="reminder",
                    related_entity="appointment",
                    related_entity_id=up_appt.id,
                )
            )

    db.commit()
