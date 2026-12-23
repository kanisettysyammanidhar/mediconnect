export type UserRole = "patient" | "doctor" | "admin";

export interface UserSummary {
  id: number;
  email: string;
  mobile: string;
  role: UserRole;
  full_name: string;
  is_active: boolean;
  is_verified: boolean;
  patient_id?: number | null;
  patient_code?: string | null;
  doctor_id?: number | null;
  doctor_code?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  is_approved?: boolean | null;
}

export interface HospitalOption {
  name: string;
  address: string;
  doctor_count: number;
  department_count: number;
}

export interface Department {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  common_symptoms?: string | null;
  doctor_count?: number;
  is_active?: boolean;
  display_order?: number;
}

export interface AvailabilityWindow {
  id?: number;
  day_of_week: number;
  day_name?: string;
  start_time: string;
  end_time: string;
  slot_duration_mins: number;
  max_patients: number;
  is_active?: boolean;
}

export interface DoctorPublic {
  id: number;
  doctor_code: string;
  full_name: string;
  department_id: number;
  department_name: string;
  department_slug?: string;
  qualification: string;
  experience_years: number;
  consultation_fee: number;
  avg_consultation_minutes: number;
  hospital_name?: string;
  hospital_location: string;
  bio?: string | null;
  photo_url?: string | null;
  availability_status: string;
  rating_avg: number;
  rating_count: number;
  available_days: string[];
  available_day_numbers?: number[];
  availability_windows?: AvailabilityWindow[];
  reviews?: { id: number; rating: number; comment?: string; created_at: string }[];
}

export interface TimeSlot {
  time_slot: string;
  is_booked: boolean;
  is_past: boolean;
  is_available: boolean;
}

export interface QueueInfo {
  token_number: number | null;
  current_token: number | null;
  patients_ahead: number;
  estimated_wait_mins: number;
  queue_status: string | null;
  avg_consultation_minutes: number;
  arrived_at?: string | null;
  called_at?: string | null;
  completed_at?: string | null;
  disclaimer: string;
}

export interface PaymentInfo {
  id: number;
  amount: number;
  currency: string;
  provider: string;
  status: string;
  provider_order_id?: string | null;
  provider_payment_id?: string | null;
  paid_at?: string | null;
}

export interface AppointmentItem {
  id: number;
  registration_number: string;
  patient_id: number;
  patient_code?: string;
  patient_name?: string;
  doctor_id: number;
  doctor_code?: string;
  doctor_name?: string;
  doctor_qualification?: string;
  consultation_fee: number;
  hospital_location?: string;
  hospital_address?: string;
  hospital_name?: string;
  hospital_phone?: string;
  department_id: number;
  department_name?: string;
  symptom_description: string;
  appointment_date: string;
  time_slot: string;
  estimated_reporting_time?: string;
  estimated_consultation_time?: string;
  status: string;
  consultation_notes?: string | null;
  follow_up_date?: string | null;
  follow_up_notes?: string | null;
  cancellation_reason?: string | null;
  booking_date?: string;
  queue: QueueInfo;
  payment?: PaymentInfo | null;
  has_prescription?: boolean;
  has_feedback?: boolean;
  feedback_rating?: number | null;
  patient_details?: {
    patient_id: number;
    patient_code: string;
    full_name: string;
    email: string;
    mobile: string;
    date_of_birth: string;
    gender: string;
    blood_group?: string | null;
    allergies?: string | null;
    emergency_contact?: string | null;
  };
  medical_records?: MedicalRecordItem[];
  prescriptions?: PrescriptionItem[];
  prior_visits_with_doctor?: {
    id: number;
    registration_number: string;
    appointment_date: string;
    status: string;
    consultation_notes?: string | null;
  }[];
}

export interface MedicalRecordItem {
  id: number;
  patient_id?: number;
  appointment_id?: number | null;
  title: string;
  record_type: string;
  file_name: string;
  mime_type?: string;
  file_size: number;
  description?: string | null;
  uploaded_at: string;
}

export interface Medication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface PrescriptionItem {
  id: number;
  appointment_id?: number;
  registration_number?: string;
  doctor_id?: number;
  doctor_name?: string;
  department_name?: string;
  patient_name?: string;
  patient_code?: string;
  diagnosis?: string | null;
  medications: Medication[];
  advice?: string | null;
  follow_up_date?: string | null;
  has_file: boolean;
  file_name?: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
}
