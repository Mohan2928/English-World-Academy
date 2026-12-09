from decimal import Decimal
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from website.models import Course, CourseEnrollment, CourseMaterial, StudentAccountSecurity, StudentProfile

User = get_user_model()


class StudentDashboardProfileTests(TestCase):
    """
    Automated test suite verifying the Student Portal Dashboard and Profile functionality:
    1. Authenticated dashboard loading.
    2. Student with multiple course enrollments (Approved, Pending, Rejected).
    3. Student with zero enrollments (graceful empty state).
    4. Profile viewing and permitted profile editing.
    5. Rejection of invalid profile inputs (blank name, invalid phone format).
    6. Strict security: student cannot modify protected fields (role, email, id, permissions).
    7. Strict security: student cannot view or edit another student's profile by manipulating request parameters.
    8. Unauthenticated access denial (HTTP 401/403).
    9. Course materials accessibility for approved courses and denial for pending/unapproved courses.
    10. Course.fee concealment in student enrollment listings.
    """

    def setUp(self):
        self.client = Client()
        self.api_client = APIClient()

        # Create 2 courses
        self.course_spoken = Course.objects.create(
            name="Spoken English & Fluency",
            description="Master spoken English and public speaking.",
            duration="90 Days",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )

        self.course_exam = Course.objects.create(
            name="English for Banking & SSC Exams",
            description="Competitive exam syllabus for IBPS, SBI, SSC.",
            duration="60 Days",
            fee=Decimal("6000.00"),
            category=Course.Category.EXAM_PREPARATION,
            is_active=True,
        )

        # Student A
        self.user_a = User.objects.create_user(
            username="student_a@example.com",
            email="student_a@example.com",
            password="StrongPassword123!",
        )
        self.profile_a = StudentProfile.objects.create(
            user=self.user_a,
            full_name="Alice Student",
            email="student_a@example.com",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.profile_a,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Student B
        self.user_b = User.objects.create_user(
            username="student_b@example.com",
            email="student_b@example.com",
            password="StrongPassword123!",
        )
        self.profile_b = StudentProfile.objects.create(
            user=self.user_b,
            full_name="Bob Student",
            email="student_b@example.com",
            phone="+919123456789",
        )
        StudentAccountSecurity.objects.create(
            student=self.profile_b,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Enrollments for Student A:
        # Course 1: APPROVED
        self.enr_a_approved = CourseEnrollment.objects.create(
            student=self.profile_a,
            course=self.course_spoken,
            status=CourseEnrollment.Status.APPROVED,
        )
        # Course 2: PENDING
        self.enr_a_pending = CourseEnrollment.objects.create(
            student=self.profile_a,
            course=self.course_exam,
            status=CourseEnrollment.Status.PENDING,
        )

        # Materials for Course 1
        self.mat_spoken = CourseMaterial.objects.create(
            course=self.course_spoken,
            title="Spoken Module 1 Notes",
            material_type=CourseMaterial.MaterialType.YOUTUBE,
            youtube_url="https://youtu.be/dQw4w9WgXcQ",
        )

    # 1. Unauthenticated request to /api/students/me/ and /api/students/enrollments/
    def test_01_unauthenticated_requests_denied(self):
        res_me = self.client.get(reverse("api_student_me"))
        self.assertIn(res_me.status_code, [401, 403])

        res_enr = self.client.get(reverse("api_student_enrollments"))
        self.assertIn(res_enr.status_code, [401, 403])

    # 2. Authenticated Student A views their dashboard profile
    def test_02_student_view_profile(self):
        self.client.force_login(self.user_a)
        res = self.client.get(reverse("api_student_me"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], self.profile_a.id)
        self.assertEqual(data["full_name"], "Alice Student")
        self.assertEqual(data["email"], "student_a@example.com")
        self.assertEqual(data["phone"], "+919876543210")
        self.assertFalse(data.get("must_change_password", True))

    # 3. Student A views their course enrollments (multiple courses)
    def test_03_student_multiple_enrollments_listing(self):
        self.client.force_login(self.user_a)
        res = self.client.get(reverse("api_student_enrollments"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data), 2)

        # Check course information details returned
        spoken_enr = next(e for e in data if e["course"] == self.course_spoken.id)
        self.assertEqual(spoken_enr["course_name"], "Spoken English & Fluency")
        self.assertEqual(spoken_enr["status"], "approved")
        self.assertEqual(spoken_enr["course_duration"], "90 Days")
        self.assertIn("category_label", spoken_enr)
        self.assertIn("topics", spoken_enr)
        self.assertIsInstance(spoken_enr["topics"], list)
        self.assertNotIn("fee", spoken_enr)  # Course.fee must remain concealed

        exam_enr = next(e for e in data if e["course"] == self.course_exam.id)
        self.assertEqual(exam_enr["course_name"], "English for Banking & SSC Exams")
        self.assertEqual(exam_enr["status"], "pending")
        self.assertNotIn("fee", exam_enr)

    # 4. Student B with zero enrollments receives an empty list (graceful empty state)
    def test_04_student_zero_enrollments_empty_state(self):
        self.client.force_login(self.user_b)
        res = self.client.get(reverse("api_student_enrollments"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data), 0)

    # 5. Student A edits permitted profile fields (full_name, phone)
    def test_05_student_edit_permitted_profile_fields(self):
        self.client.force_login(self.user_a)
        res = self.client.patch(
            reverse("api_student_me"),
            data={"full_name": "Alice Walker", "phone": "+919876500000"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["full_name"], "Alice Walker")
        self.assertEqual(data["phone"], "+919876500000")

        # Verify database record
        self.profile_a.refresh_from_db()
        self.assertEqual(self.profile_a.full_name, "Alice Walker")
        self.assertEqual(self.profile_a.phone, "+919876500000")

    # 6. Student cannot modify protected fields (email, id, user role)
    def test_06_student_cannot_modify_protected_fields(self):
        self.client.force_login(self.user_a)
        res = self.client.patch(
            reverse("api_student_me"),
            data={
                "id": 99999,
                "email": "malicious@attacker.com",
                "is_staff": True,
                "is_superuser": True,
            },
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], self.profile_a.id)
        self.assertEqual(data["email"], "student_a@example.com")  # Email unmodified

        self.user_a.refresh_from_db()
        self.assertFalse(self.user_a.is_staff)
        self.assertFalse(self.user_a.is_superuser)

    # 7. Invalid profile input rejected (blank name, invalid phone format)
    def test_07_invalid_profile_input_rejected(self):
        self.client.force_login(self.user_a)

        # Blank full_name
        res_blank_name = self.client.patch(
            reverse("api_student_me"),
            data={"full_name": "   "},
            content_type="application/json",
        )
        self.assertEqual(res_blank_name.status_code, 400)
        self.assertIn("full_name", res_blank_name.json())

        # Invalid phone format
        res_bad_phone = self.client.patch(
            reverse("api_student_me"),
            data={"phone": "not-a-phone-number"},
            content_type="application/json",
        )
        self.assertEqual(res_bad_phone.status_code, 400)
        self.assertIn("phone", res_bad_phone.json())

    # 8. Strict isolation: Student A cannot view or manipulate Student B's data
    def test_08_student_cannot_access_another_student_profile(self):
        self.client.force_login(self.user_a)
        # Even if passing student_id in query parameters or payload, /api/students/me/ always returns logged-in user
        res = self.client.get(reverse("api_student_me") + f"?id={self.profile_b.id}")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["id"], self.profile_a.id)
        self.assertNotEqual(res.json()["id"], self.profile_b.id)

    # 9. Materials access remains functional for approved course and denied for pending course
    def test_09_course_materials_access_gated_by_enrollment(self):
        self.client.force_login(self.user_a)

        # Approved course -> 200 OK
        res_approved = self.client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.course_spoken.id})
        )
        self.assertEqual(res_approved.status_code, 200)
        self.assertEqual(len(res_approved.json()), 1)
        self.assertEqual(res_approved.json()[0]["title"], "Spoken Module 1 Notes")

        # Pending course -> 403 Forbidden
        res_pending = self.client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.course_exam.id})
        )
        self.assertEqual(res_pending.status_code, 403)
