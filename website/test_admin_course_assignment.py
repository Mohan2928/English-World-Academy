from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from website.models import (
    AuditLog,
    Course,
    CourseEnrollment,
    CourseMaterial,
    StudentAccountSecurity,
    StudentProfile,
)

User = get_user_model()


class AdminCourseAssignmentTests(TestCase):
    def setUp(self):
        self.admin_client = Client(enforce_csrf_checks=True)
        self.student_client = Client(enforce_csrf_checks=True)
        self.anon_client = Client(enforce_csrf_checks=True)

        self.admin_user = User.objects.create_superuser(
            username="assign_admin",
            email="assign_admin@englishworldacademy.com",
            password="AdminStrongPassword!123",
            is_staff=True,
            is_superuser=True,
        )

        self.student_user = User.objects.create_user(
            username="assign_student@example.com",
            email="assign_student@example.com",
            password="StudentStrongPassword!123",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Assignment Test Student",
            email="assign_student@example.com",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.student_profile,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        self.active_course = Course.objects.create(
            name="Spoken English Mastery",
            description="Practical spoken English course.",
            duration="90 Days",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )
        self.inactive_course = Course.objects.create(
            name="Legacy Archived Course",
            description="Inactive course.",
            duration="30 Days",
            fee=Decimal("2000.00"),
            category=Course.Category.COMMUNICATION,
            is_active=False,
        )
        self.material = CourseMaterial.objects.create(
            course=self.active_course,
            title="Lesson 1 Notes",
            description="Intro PDF",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
            file=SimpleUploadedFile("lesson1.pdf", b"%PDF-1.4\ntest", content_type="application/pdf"),
        )

    def _login_admin(self):
        self.admin_client.force_login(self.admin_user)
        self.admin_client.get(reverse("api_csrf"))
        return self.admin_client.cookies["csrftoken"].value

    def _login_student(self):
        self.student_client.force_login(self.student_user)
        self.student_client.get(reverse("api_csrf"))
        return self.student_client.cookies["csrftoken"].value

    def test_01_admin_assigns_existing_active_course_as_pending_with_audit(self):
        csrf = self._login_admin()
        res = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {
                "student": self.student_profile.id,
                "course": self.active_course.id,
                "admin_remarks": "Assigned at front desk",
            },
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["status"], CourseEnrollment.Status.PENDING)
        self.assertEqual(data["student"]["id"], self.student_profile.id)
        self.assertEqual(data["course"]["id"], self.active_course.id)
        self.assertEqual(data["admin_remarks"], "Assigned at front desk")

        enrollment = CourseEnrollment.objects.get(student=self.student_profile, course=self.active_course)
        self.assertEqual(enrollment.status, CourseEnrollment.Status.PENDING)

        log = AuditLog.objects.filter(
            action=AuditLog.Action.ENROLLMENT_UPDATED,
            target_type="course_enrollment",
            target_id=str(enrollment.id),
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.actor_id, self.admin_user.id)

    def test_02_non_admin_cannot_assign_courses(self):
        # Anonymous user
        self.anon_client.get(reverse("api_csrf"))
        anon_csrf = self.anon_client.cookies["csrftoken"].value
        res_anon = self.anon_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=anon_csrf,
        )
        self.assertEqual(res_anon.status_code, 403)

        # Authenticated student user
        stu_csrf = self._login_student()
        res_stu = self.student_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=stu_csrf,
        )
        self.assertEqual(res_stu.status_code, 403)
        self.assertEqual(CourseEnrollment.objects.count(), 0)

    def test_03_invalid_student_is_rejected(self):
        csrf = self._login_admin()
        res = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": 999999, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("student", res.json()["detail"].lower())
        self.assertEqual(CourseEnrollment.objects.count(), 0)

    def test_04_invalid_or_inactive_course_is_rejected(self):
        csrf = self._login_admin()

        res_missing = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": 999999},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_missing.status_code, 400)

        res_inactive = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.inactive_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_inactive.status_code, 400)
        self.assertIn("inactive", res_inactive.json()["detail"].lower())
        self.assertEqual(CourseEnrollment.objects.count(), 0)

    def test_05_duplicate_enrollment_is_rejected(self):
        csrf = self._login_admin()
        first = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(first.status_code, 201)

        dup = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(dup.status_code, 400)
        self.assertIn("already enrolled", dup.json()["detail"].lower())
        self.assertEqual(CourseEnrollment.objects.count(), 1)

    def test_06_student_gets_access_only_after_admin_approval(self):
        admin_csrf = self._login_admin()
        assign_res = self.admin_client.post(
            reverse("api_admin_enrollments"),
            {"student": self.student_profile.id, "course": self.active_course.id},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=admin_csrf,
        )
        self.assertEqual(assign_res.status_code, 201)
        enrollment_id = assign_res.json()["id"]

        # While pending, student is denied course materials
        self._login_student()
        pending_res = self.student_client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.active_course.id})
        )
        self.assertEqual(pending_res.status_code, 403)

        # Admin approves enrollment
        approve_res = self.admin_client.patch(
            reverse("api_admin_enrollment_detail", kwargs={"pk": enrollment_id}),
            {"status": CourseEnrollment.Status.APPROVED},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=admin_csrf,
        )
        self.assertEqual(approve_res.status_code, 200)
        self.assertEqual(approve_res.json()["status"], CourseEnrollment.Status.APPROVED)

        # Audit log records approval
        approval_log = AuditLog.objects.filter(
            action=AuditLog.Action.ENROLLMENT_APPROVED,
            target_type="course_enrollment",
            target_id=str(enrollment_id),
        ).first()
        self.assertIsNotNone(approval_log)

        # After approval, student can access course materials (and fees remain hidden)
        approved_res = self.student_client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.active_course.id})
        )
        self.assertEqual(approved_res.status_code, 200)
        self.assertEqual(len(approved_res.json()), 1)
        self.assertNotIn("fee", str(approved_res.json()).lower())
