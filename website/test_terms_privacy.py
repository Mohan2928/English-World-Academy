from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from website.models import Course, CourseEnrollment, GrammarLesson, StudentProfile, StudentAccountSecurity

User = get_user_model()


class TermsAndPrivacyPolicyTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="student_test@example.com",
            email="student_test@example.com",
            password="TemporaryPassword123!",
        )
        self.student = StudentProfile.objects.create(
            user=self.user,
            full_name="Terms Test Student",
            phone="+919876543210",
        )
        self.security = StudentAccountSecurity.objects.create(
            student=self.student,
            must_change_password=True,
            agreed_to_terms=False,
            agreed_to_terms_at=None,
        )
        self.course = Course.objects.create(
            name="Spoken English Mastery",
            description="Comprehensive spoken English course",
            duration="3 Months",
            category="spoken",
            is_active=True,
        )
        self.grammar = GrammarLesson.objects.create(
            title="Present Continuous Tense",
            difficulty="beginner",
            topic="Tenses",
            is_published=True,
        )

    def test_security_model_fields_default(self):
        """Verify model fields exist with correct defaults."""
        sec = self.student.security
        self.assertFalse(sec.agreed_to_terms)
        self.assertIsNone(sec.agreed_to_terms_at)

    def test_first_login_password_change_requires_terms_acceptance(self):
        """First login must require agreement to Terms & Conditions and Privacy Policy."""
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            "/api/students/change-password/",
            {
                "current_password": "TemporaryPassword123!",
                "new_password": "NewSecurePassword456!",
                "confirm_password": "NewSecurePassword456!",
                # agree_terms omitted
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("agree to the Terms & Conditions and Privacy Policy", response.data.get("detail", ""))

        self.security.refresh_from_db()
        self.assertFalse(self.security.agreed_to_terms)
        self.assertIsNone(self.security.agreed_to_terms_at)
        self.assertTrue(self.security.must_change_password)

    def test_first_login_password_change_succeeds_with_terms_acceptance(self):
        """First login password change with agreement sets agreed_to_terms and timestamp."""
        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            "/api/students/change-password/",
            {
                "current_password": "TemporaryPassword123!",
                "new_password": "NewSecurePassword456!",
                "confirm_password": "NewSecurePassword456!",
                "agree_terms": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.security.refresh_from_db()
        self.assertTrue(self.security.agreed_to_terms)
        self.assertIsNotNone(self.security.agreed_to_terms_at)
        self.assertFalse(self.security.must_change_password)
        self.assertTrue(self.user.check_password("NewSecurePassword456!"))

    def test_existing_activated_student_blocked_from_portal_until_terms_accepted(self):
        """An already activated student (must_change_password=False) with agreed_to_terms=False is blocked from protected portal APIs."""
        self.security.must_change_password = False
        self.security.agreed_to_terms = False
        self.security.agreed_to_terms_at = None
        self.security.save()

        # Enroll student in course
        CourseEnrollment.objects.create(
            student=self.student,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )

        self.client.force_authenticate(user=self.user)

        # 1. Enrollments API is blocked by IsStudentTermsAgreed
        res_enroll = self.client.get("/api/students/enrollments/")
        self.assertEqual(res_enroll.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("Terms & Conditions and Privacy Policy", res_enroll.data.get("detail", ""))

        # 2. Grammar learning API is blocked
        res_grammar = self.client.get("/api/learning/grammar/")
        self.assertEqual(res_grammar.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Course materials endpoint is blocked
        res_materials = self.client.get(f"/api/students/courses/{self.course.id}/materials/")
        self.assertEqual(res_materials.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Profile update (PATCH) is blocked
        res_patch = self.client.patch("/api/students/me/", {"phone": "+919999900000"}, format="json")
        self.assertEqual(res_patch.status_code, status.HTTP_403_FORBIDDEN)

        # 5. GET /api/students/me/ returns must_agree_to_terms: True to inform the frontend
        res_me = self.client.get("/api/students/me/")
        self.assertEqual(res_me.status_code, status.HTTP_200_OK)
        self.assertFalse(res_me.data["agreed_to_terms"])
        self.assertTrue(res_me.data["must_agree_to_terms"])

    def test_existing_activated_student_accepts_terms_via_endpoint(self):
        """Activated student accepts terms via POST /api/students/accept-terms/ without resetting or altering password."""
        self.security.must_change_password = False
        self.security.agreed_to_terms = False
        self.security.save()

        CourseEnrollment.objects.create(
            student=self.student,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )

        self.client.force_authenticate(user=self.user)

        # Reject without agree_terms=True
        res_fail = self.client.post("/api/students/accept-terms/", {"agree_terms": False}, format="json")
        self.assertEqual(res_fail.status_code, status.HTTP_400_BAD_REQUEST)

        # Accept with agree_terms=True
        res_success = self.client.post("/api/students/accept-terms/", {"agree_terms": True}, format="json")
        self.assertEqual(res_success.status_code, status.HTTP_200_OK)
        self.assertTrue(res_success.data["agreed_to_terms"])
        self.assertIsNotNone(res_success.data["agreed_to_terms_at"])

        # Database state updated securely
        self.security.refresh_from_db()
        self.assertTrue(self.security.agreed_to_terms)
        self.assertIsNotNone(self.security.agreed_to_terms_at)
        self.assertFalse(self.security.must_change_password)

        # Access to enrollments and learning is restored
        res_enroll_after = self.client.get("/api/students/enrollments/")
        self.assertEqual(res_enroll_after.status_code, status.HTTP_200_OK)

        res_grammar_after = self.client.get("/api/learning/grammar/")
        self.assertEqual(res_grammar_after.status_code, status.HTTP_200_OK)

    def test_already_accepted_student_has_full_immediate_access(self):
        """Student who has already accepted terms has full, uninterrupted access."""
        self.security.must_change_password = False
        self.security.agreed_to_terms = True
        self.security.agreed_to_terms_at = timezone.now()
        self.security.save()

        CourseEnrollment.objects.create(
            student=self.student,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )

        self.client.force_authenticate(user=self.user)
        res_enroll = self.client.get("/api/students/enrollments/")
        self.assertEqual(res_enroll.status_code, status.HTTP_200_OK)

        res_grammar = self.client.get("/api/learning/grammar/")
        self.assertEqual(res_grammar.status_code, status.HTTP_200_OK)

        res_status = self.client.get("/api/students/password-status/")
        self.assertEqual(res_status.status_code, status.HTTP_200_OK)
        self.assertFalse(res_status.data["must_change_password"])
        self.assertFalse(res_status.data["must_agree_to_terms"])
        self.assertTrue(res_status.data["agreed_to_terms"])

    def test_admin_portal_access_unaffected_by_student_terms_guard(self):
        """Admins continue to access admin endpoints normally without student consent blocking."""
        admin_user = User.objects.create_superuser(
            username="admin@englishworldacademy.com",
            email="admin@englishworldacademy.com",
            password="AdminPassword123!",
        )
        self.client.force_authenticate(user=admin_user)
        response = self.client.get("/api/admin/me/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_public_registration_endpoint_rejects_with_disabled_message(self):
        """Registration endpoint rejects any public self-registration with 403 Forbidden, maintaining offline admission safety."""
        response = self.client.post(
            "/api/students/register/",
            {
                "full_name": "Public Candidate",
                "email": "candidate@example.com",
                "password": "Password123!",
                "confirm_password": "Password123!",
                "phone": "+919999999999",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("registration is disabled", response.data.get("detail", ""))
