/**
 * Foundational Domain Types for English World Academy.
 * Derived directly from existing Django models and DRF serializers.
 */

export * from "./api";

/* =========================================================================
 * 1. User & Authentication
 * ========================================================================= */

export interface StudentProfile {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  must_change_password?: boolean;
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
  is_superuser: boolean;
}

export interface AuthState {
  student: StudentProfile | null;
  loading: boolean;
}

export interface AdminAuthState {
  admin: AdminUser | null;
  loading: boolean;
}

/* =========================================================================
 * 2. Courses & Materials
 * ========================================================================= */

export type CourseCategory = "spoken" | "exam" | "career" | "communication";

export interface Course {
  id: number;
  name: string;
  description: string;
  duration: string;
  fee?: string | number | null; // Admin-only field; excluded in student/public views
  image: string | null;
  image_url: string | null;
  category: CourseCategory;
  category_label?: string;
  target_audience?: string;
  topics?: string[];
  features?: string[];
  is_active: boolean;
  is_public?: boolean;
  created_at: string;
  enrolled_count?: number; // Admin-only field
}

export type MaterialType = "document" | "archive" | "video" | "youtube";

export interface CourseMaterial {
  id: number;
  course: number;
  course_name?: string;
  title: string;
  description: string;
  material_type: MaterialType;
  file: string | null;
  file_name?: string | null;
  file_size: number | null;
  file_size_formatted?: string | null;
  mime_type: string | null;
  youtube_url: string | null;
  youtube_id?: string | null;
  download_url?: string;
  created_at: string;
  updated_at?: string;
}

/* =========================================================================
 * 3. Course Enrollments
 * ========================================================================= */

export type EnrollmentStatus = "pending" | "approved" | "rejected";

export interface CourseEnrollment {
  id: number;
  student: number | StudentProfile;
  course: number | Course;
  student_name?: string;
  student_email?: string;
  course_name?: string;
  course_category?: string;
  enrolled_at: string;
  status: EnrollmentStatus;
  admin_remarks?: string;
}

/* =========================================================================
 * 4. Contact & Demo Enquiries
 * ========================================================================= */

export type EnquiryStatus = "new" | "in_progress" | "resolved" | "archived";

export interface ContactEnquiry {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  message: string;
  status: EnquiryStatus;
  status_label?: string;
  admin_notes: string;
  resolved_at: string | null;
  created_at: string;
  is_demo?: boolean;
  demo_course?: string | null;
  demo_batch?: string | null;
  demo_notes?: string | null;
}

export interface ContactSubmissionPayload {
  full_name: string;
  email: string;
  phone: string;
  message: string;
  website?: string; // Honeypot spam defense
}

/* =========================================================================
 * 5. Reviews & Gallery
 * ========================================================================= */

export interface Review {
  id: number | string;
  name: string;
  rating: number;
  message: string;
  approved: boolean;
  created_at?: string;
}

export interface ReviewSubmissionPayload {
  name: string;
  rating: number;
  message: string;
  website?: string; // Honeypot spam defense
}

export interface GalleryImage {
  id: number;
  title: string;
  image: string;
  image_url: string;
  uploaded_at: string;
}

/* =========================================================================
 * 6. Admin Dashboard Statistics
 * ========================================================================= */

export interface DashboardStats {
  total_students: number;
  total_courses: number;
  active_courses: number;
  total_enrollments: number;
  pending_enrollments: number;
  approved_enrollments: number;
  total_enquiries: number;
  demo_enquiries: number;
  general_enquiries: number;
  pending_enquiries: number;
  pending_reviews: number;
  total_gallery_images: number;
}
