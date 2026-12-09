from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from website.models import Course, CourseEnrollment, StudentAccountSecurity, StudentProfile

User = get_user_model()


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@englishworldacademy.com",
    ACADEMY_ADMIN_EMAIL="office@englishworldacademy.com",
)
class EmailNotificationsTests(TestCase):
    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username="notif_admin",
            email="notif_admin@test.local",
            password="AdminPass123!",
        )
        self.course = Course.objects.create(
            name="Notification Test Course",
            description="Internal",
            duration="6 weeks",
            fee=3500,
            category="spoken",
            is_public=False,
            is_active=True,
        )
        self.anon_client = APIClient()
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin_user)

    def tearDown(self):
        cache.clear()
        super().tearDown()

    def test_enquiry_sends_visitor_confirmation_and_admin_notification(self):
        res = self.anon_client.post(
            "/api/contact/",
            {
                "full_name": "Visitor One",
                "email": "visitor1@test.local",
                "phone": "+919000000001",
                "message": "Please share batch timings.",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(mail.outbox), 2)
        recipients = {m.to[0]: m for m in mail.outbox}
        self.assertIn("visitor1@test.local", recipients)
        self.assertIn("office@englishworldacademy.com", recipients)
        self.assertIn("Received Your Enquiry", recipients["visitor1@test.local"].subject)
        self.assertIn("New Enquiry Received", recipients["office@englishworldacademy.com"].subject)

    def test_honeypot_enquiry_sends_no_emails(self):
        res = self.anon_client.post(
            "/api/contact/",
            {
                "full_name": "Bot",
                "email": "bot@test.local",
                "phone": "+919000000002",
                "message": "Automated bot enquiry message",
                "website": "http://spam.example",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(mail.outbox), 0)

    def test_student_creation_and_reset_never_email_plaintext_passwords(self):
        with self.captureOnCommitCallbacks(execute=True):
            res = self.admin_client.post(
                "/api/admin/students/",
                {
                    "full_name": "Notif Student",
                    "email": "notif_stu@test.local",
                    "phone": "+919000000003",
                },
                format="json",
            )
        self.assertEqual(res.status_code, 201)
        temp_pw = res.data["temporary_password"]
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["notif_stu@test.local"])
        self.assertNotIn(temp_pw, mail.outbox[0].body)

        mail.outbox.clear()
        student_id = res.data["student"]["id"]
        with self.captureOnCommitCallbacks(execute=True):
            rst_res = self.admin_client.post(f"/api/admin/students/{student_id}/reset-password/")
        self.assertEqual(rst_res.status_code, 200)
        new_temp_pw = rst_res.data["temporary_password"]
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["notif_stu@test.local"])
        self.assertNotIn(new_temp_pw, mail.outbox[0].body)

    def test_enrollment_approval_rejection_and_duplicate_protection(self):
        stu_user = User.objects.create_user(
            username="enr_stu@test.local",
            email="enr_stu@test.local",
            password="StudentPass123!",
        )
        student = StudentProfile.objects.create(
            user=stu_user,
            full_name="Enroll Student",
            email="enr_stu@test.local",
            phone="+919000000004",
        )
        StudentAccountSecurity.objects.create(student=student, must_change_password=False, agreed_to_terms=True)
        enrollment = CourseEnrollment.objects.create(
            student=student,
            course=self.course,
            status=CourseEnrollment.Status.PENDING,
        )

        # Approve -> 1 email
        with self.captureOnCommitCallbacks(execute=True):
            res1 = self.admin_client.patch(
                f"/api/admin/enrollments/{enrollment.id}/",
                {"status": "approved"},
                format="json",
            )
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Approved", mail.outbox[0].subject)

        # Repeated patch with same status or remarks only -> 0 duplicate emails
        with self.captureOnCommitCallbacks(execute=True):
            res2 = self.admin_client.patch(
                f"/api/admin/enrollments/{enrollment.id}/",
                {"status": "approved", "admin_remarks": "Verified"},
                format="json",
            )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)

        # Transition to rejected -> 1 new email
        with self.captureOnCommitCallbacks(execute=True):
            res3 = self.admin_client.patch(
                f"/api/admin/enrollments/{enrollment.id}/",
                {"status": "rejected", "admin_remarks": "Batch full"},
                format="json",
            )
        self.assertEqual(res3.status_code, 200)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Batch full", mail.outbox[1].body)

    def test_admin_password_recovery_email_still_works(self):
        res = self.anon_client.post(
            "/api/admin/password-reset/",
            {"email": "notif_admin@test.local"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["notif_admin@test.local"])
        self.assertIn("/admin-portal/reset-password?uid=", mail.outbox[0].body)

    def test_smtp_failure_does_not_break_core_operations(self):
        with patch("website.notifications.send_mail", side_effect=OSError("SMTP connection refused")):
            res = self.anon_client.post(
                "/api/contact/",
                {
                    "full_name": "Resilient Visitor",
                    "email": "resilient@test.local",
                    "phone": "+919000000005",
                    "message": "Testing SMTP failure handling",
                },
                format="json",
            )
            self.assertEqual(res.status_code, 201)

            with self.captureOnCommitCallbacks(execute=True):
                stu_res = self.admin_client.post(
                    "/api/admin/students/",
                    {
                        "full_name": "Resilient Student",
                        "email": "resilient_stu@test.local",
                        "phone": "+919000000006",
                    },
                    format="json",
                )
            self.assertEqual(stu_res.status_code, 201)
