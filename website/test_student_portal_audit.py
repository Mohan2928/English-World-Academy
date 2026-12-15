from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone
from website.models import Course, CourseEnrollment, StudentAccountSecurity, StudentProfile

User = get_user_model()


class StudentPortalFunctionalAuditTests(TestCase):
    def setUp(self):
        self.client = Client()
        self.active_course = Course.objects.create(
            name="Spoken English Mastery",
            description="Comprehensive spoken English training.",
            duration="3 Months",
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )
        self.inactive_course = Course.objects.create(
            name="Archived Course",
            description="No longer active.",
            duration="1 Month",
            category=Course.Category.CAREER_DEVELOPMENT,
            is_active=False,
        )
        self.valid_student_data = {
            "full_name": "Audit Student",
            "email": "audit_student@example.com",
            "phone": "+919606612772",
            "password": "StrongStudentPass!99",
            "confirm_password": "StrongStudentPass!99",
        }

    def create_student_account(self, email="audit_student@example.com", password="StrongStudentPass!99", must_change_password=False):
        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name="Audit Student",
        )
        profile = StudentProfile.objects.create(
            user=user,
            full_name="Audit Student",
            email=email,
            phone="+919606612772",
        )
        StudentAccountSecurity.objects.create(
            student=profile,
            must_change_password=must_change_password,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )
        return profile

    # 1. Public student registration is disabled (admin-provisioned only)
    def test_01_public_student_registration_disabled(self):
        response = self.client.post(
            reverse("api_student_register"),
            self.valid_student_data,
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(email="audit_student@example.com").exists())
        self.assertFalse(StudentProfile.objects.filter(email="audit_student@example.com").exists())

    # 2. Student login using valid credentials
    def test_02_student_login_valid_credentials(self):
        self.create_student_account()
        login_response = self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(login_response.status_code, 200)
        data = login_response.json()
        self.assertIn("Signed in successfully", data.get("detail", ""))
        self.assertIn("student", data)
        self.assertEqual(data["student"]["email"], "audit_student@example.com")
        self.assertIn("must_change_password", data)
        self.assertIn("sessionid", self.client.cookies)

    # 3. Login failure with invalid credentials
    def test_03_login_failure_invalid_credentials(self):
        self.create_student_account()

        bad_pass_response = self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "WrongPassword123!"},
            content_type="application/json",
        )
        self.assertEqual(bad_pass_response.status_code, 400)
        self.assertIn("detail", bad_pass_response.json())

        bad_email_response = self.client.post(
            reverse("api_student_login"),
            {"email": "nonexistent@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(bad_email_response.status_code, 400)

    # 4. Session persistence after refreshing the browser
    def test_04_session_persistence(self):
        self.create_student_account()
        self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )

        # Subsequent requests simulate browser refreshes and page loads with cookie
        refresh_1 = self.client.get(reverse("api_student_me"))
        self.assertEqual(refresh_1.status_code, 200)
        self.assertEqual(refresh_1.json()["email"], "audit_student@example.com")

        refresh_2 = self.client.get(reverse("api_student_me"))
        self.assertEqual(refresh_2.status_code, 200)
        self.assertEqual(refresh_2.json()["full_name"], "Audit Student")

    # 5. Protected dashboard access
    def test_05_protected_dashboard_access(self):
        unauthed_client = Client()
        res_me = unauthed_client.get(reverse("api_student_me"))
        self.assertIn(res_me.status_code, [401, 403])

        res_enrollments = unauthed_client.get(reverse("api_student_enrollments"))
        self.assertIn(res_enrollments.status_code, [401, 403])

        res_logout = unauthed_client.post(reverse("api_student_logout"))
        self.assertIn(res_logout.status_code, [401, 403])

    # 6. Student logout
    def test_06_student_logout(self):
        self.create_student_account()
        login_res = self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)

        logout_response = self.client.post(reverse("api_student_logout"))
        self.assertEqual(logout_response.status_code, 200)

        # Accessing /api/students/me/ after logout must be blocked
        after_logout_res = self.client.get(reverse("api_student_me"))
        self.assertIn(after_logout_res.status_code, [401, 403])

    def test_student_logout_get_not_allowed(self):
        self.create_student_account()
        login_res = self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)

        logout_get_response = self.client.get(reverse("api_student_logout"))
        self.assertEqual(logout_get_response.status_code, 405)

    # 7. Student profile update using PATCH
    def test_07_student_profile_update_using_patch(self):
        self.create_student_account()
        self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )

        patch_payload = {
            "full_name": "Audit Student Renamed",
            "phone": "+919888877777",
            "email": "hacker@example.com",  # Email is read-only and must be ignored
        }
        patch_response = self.client.patch(
            reverse("api_student_me"),
            patch_payload,
            content_type="application/json",
        )
        self.assertEqual(patch_response.status_code, 200)
        data = patch_response.json()
        self.assertEqual(data["full_name"], "Audit Student Renamed")
        self.assertEqual(data["phone"], "+919888877777")
        self.assertEqual(data["email"], "audit_student@example.com")  # Email remains unchanged

        # Verify DB record
        profile = StudentProfile.objects.get(email="audit_student@example.com")
        self.assertEqual(profile.full_name, "Audit Student Renamed")
        self.assertEqual(profile.phone, "+919888877777")

    # 8. Course list loading
    def test_08_course_list_loading(self):
        response = self.client.get(reverse("api_courses"))
        self.assertEqual(response.status_code, 200)
        courses = response.json()
        self.assertIsInstance(courses, list)
        self.assertEqual(len(courses), 1)
        self.assertEqual(courses[0]["name"], "Spoken English Mastery")
        self.assertEqual(courses[0]["category_label"], "Spoken English")

    # 9. Course enrollment submission
    def test_09_course_enrollment_submission(self):
        self.create_student_account()
        self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )

        enroll_url = reverse("api_course_enroll", kwargs={"pk": self.active_course.pk})
        enroll_response = self.client.post(
            enroll_url,
            {"course": self.active_course.pk},
            content_type="application/json",
        )
        self.assertEqual(enroll_response.status_code, 201)
        enroll_data = enroll_response.json()
        self.assertEqual(enroll_data["enrollment"]["course_name"], "Spoken English Mastery")
        self.assertEqual(enroll_data["enrollment"]["status"], CourseEnrollment.Status.PENDING)

        # Duplicate enrollment should be handled gracefully (200 OK)
        dup_response = self.client.post(
            enroll_url,
            {"course": self.active_course.pk},
            content_type="application/json",
        )
        self.assertEqual(dup_response.status_code, 200)
        self.assertIn("already have an enrollment", dup_response.json()["detail"])

    # 10. Enrollment history
    def test_10_enrollment_history(self):
        self.create_student_account()
        self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )

        enroll_url = reverse("api_course_enroll", kwargs={"pk": self.active_course.pk})
        self.client.post(enroll_url, {"course": self.active_course.pk}, content_type="application/json")

        history_response = self.client.get(reverse("api_student_enrollments"))
        self.assertEqual(history_response.status_code, 200)
        history = history_response.json()
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]["course_name"], "Spoken English Mastery")
        self.assertEqual(history[0]["course_category"], "Spoken English")
        self.assertEqual(history[0]["status"], "pending")
        self.assertIn("enrolled_at", history[0])

    def test_student_cannot_enroll_in_inactive_course(self):
        profile = self.create_student_account()
        login_res = self.client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(login_res.status_code, 200)

        enroll_url = reverse("api_course_enroll", kwargs={"pk": self.inactive_course.pk})
        enroll_response = self.client.post(
            enroll_url,
            {"course": self.inactive_course.pk},
            content_type="application/json",
        )
        self.assertIn(enroll_response.status_code, [400, 404])
        self.assertFalse(
            CourseEnrollment.objects.filter(student=profile, course=self.inactive_course).exists()
        )
        self.assertEqual(CourseEnrollment.objects.filter(student=profile).count(), 0)

    # 11. CSRF protection and session cookies
    def test_11_csrf_protection_and_session_cookies(self):
        csrf_client = Client(enforce_csrf_checks=True)

        # 11a. Verify /api/csrf/ sets csrftoken cookie
        csrf_res = csrf_client.get(reverse("api_csrf"))
        self.assertEqual(csrf_res.status_code, 200)
        self.assertIn("csrftoken", csrf_client.cookies)
        token = csrf_client.cookies["csrftoken"].value

        # 11b. Attempt POST /api/students/login/ WITHOUT CSRF token -> Expect 403 Forbidden
        no_csrf_res = csrf_client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
        )
        self.assertEqual(no_csrf_res.status_code, 403)

        # 11c. Public student registration is disabled (even with CSRF token)
        reg_res = csrf_client.post(
            reverse("api_student_register"),
            self.valid_student_data,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(reg_res.status_code, 403)

        # 11d. Login with valid CSRF + credentials -> 200 OK and session cookie
        self.create_student_account()
        login_res = csrf_client.post(
            reverse("api_student_login"),
            {"email": "audit_student@example.com", "password": "StrongStudentPass!99"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertIn("sessionid", csrf_client.cookies)
