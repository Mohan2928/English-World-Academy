from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from website.models import LoginAttemptTracker, StudentProfile, StudentAccountSecurity

User = get_user_model()


@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_AUTHENTICATION_CLASSES": (
            "rest_framework.authentication.SessionAuthentication",
        ),
        "DEFAULT_THROTTLE_CLASSES": (),
        "DEFAULT_THROTTLE_RATES": {},
    }
)
class LoginSecurityLockoutTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

        # 1. Student User
        self.student_user = User.objects.create_user(
            username="student_secure@example.com",
            email="student_secure@example.com",
            password="CorrectStudentPass123!",
            is_staff=False,
            is_superuser=False,
            first_name="Secure",
            last_name="Student",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Secure Student",
            email="student_secure@example.com",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.student_profile,
            must_change_password=False,
        )

        # 2. Staff Admin User
        self.admin_user = User.objects.create_user(
            username="admin_secure",
            email="admin_secure@englishworldacademy.com",
            password="CorrectAdminPass123!",
            is_staff=True,
            is_superuser=False,
            first_name="Secure",
            last_name="Admin",
        )

        self.student_login_url = reverse("api_student_login")
        self.admin_login_url = reverse("api_admin_login")

    def tearDown(self):
        cache.clear()

    # ---------------------------------------------------------
    # Student Login Security Tests
    # ---------------------------------------------------------
    def test_01_student_login_lockout_after_5_failed_attempts(self):
        """
        Verify that 5 failed student login attempts within 5 minutes trigger a 1-hour lockout.
        Subsequent attempts within 1 hour are blocked with 403 Forbidden.
        """
        email = "student_secure@example.com"
        base_time = timezone.now()

        # 1-4 failed attempts: HTTP 400 Bad Request
        for i in range(1, 5):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(
                    self.student_login_url,
                    {"email": email, "password": "WrongPassword!"},
                    content_type="application/json",
                )
                self.assertEqual(
                    res.status_code,
                    400,
                    f"Attempt {i} should return 400 Bad Request",
                )
                self.assertIn("The email address or password is incorrect", res.json()["detail"])

        # Tracker check: 4 failed attempts
        tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
        )
        self.assertEqual(tracker.failed_attempts, 4)
        self.assertIsNone(tracker.blocked_until)

        # 5th failed attempt within 5 minutes: HTTP 403 Forbidden & Lockout
        time_5th = base_time + timedelta(seconds=50)
        with patch("django.utils.timezone.now", return_value=time_5th):
            res_5th = self.client.post(
                self.student_login_url,
                {"email": email, "password": "WrongPassword!"},
                content_type="application/json",
            )
            self.assertEqual(
                res_5th.status_code,
                403,
                "5th failed attempt should trigger 403 Forbidden lockout",
            )
            self.assertIn("temporarily blocked for 1 hour", res_5th.json()["detail"])

        # Verify tracker state: blocked_until set to ~1 hour later
        tracker.refresh_from_db()
        self.assertEqual(tracker.failed_attempts, 5)
        self.assertIsNotNone(tracker.blocked_until)
        expected_blocked = time_5th + timedelta(seconds=3600)
        self.assertEqual(tracker.blocked_until, expected_blocked)

        # 6th attempt with CORRECT credentials during lockout: still blocked (HTTP 403)
        time_6th = base_time + timedelta(minutes=10)
        with patch("django.utils.timezone.now", return_value=time_6th):
            res_6th = self.client.post(
                self.student_login_url,
                {"email": email, "password": "CorrectStudentPass123!"},
                content_type="application/json",
            )
            self.assertEqual(
                res_6th.status_code,
                403,
                "Attempt during active lockout window must remain blocked",
            )
            self.assertIn("temporarily blocked", res_6th.json()["detail"])

        # After 1 hour (3601 seconds), lockout expires and login with correct credentials succeeds
        time_after_lockout = time_5th + timedelta(seconds=3601)
        with patch("django.utils.timezone.now", return_value=time_after_lockout):
            res_success = self.client.post(
                self.student_login_url,
                {"email": email, "password": "CorrectStudentPass123!"},
                content_type="application/json",
            )
            self.assertEqual(
                res_success.status_code,
                200,
                "Login after 1-hour lockout expiration should succeed",
            )
            self.assertIn("Signed in successfully", res_success.json()["detail"])

        # Tracker is reset upon successful login
        self.assertFalse(
            LoginAttemptTracker.objects.filter(
                scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
            ).exists()
        )

    def test_02_student_successful_login_resets_failure_counter(self):
        """
        Verify that a successful login resets the failed login attempt counter.
        """
        email = "student_secure@example.com"
        base_time = timezone.now()

        # 3 failed attempts
        for i in range(1, 4):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(
                    self.student_login_url,
                    {"email": email, "password": "BadPassword"},
                    content_type="application/json",
                )
                self.assertEqual(res.status_code, 400)

        tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
        )
        self.assertEqual(tracker.failed_attempts, 3)

        # Successful login on 4th attempt
        current_time = base_time + timedelta(seconds=40)
        with patch("django.utils.timezone.now", return_value=current_time):
            res_ok = self.client.post(
                self.student_login_url,
                {"email": email, "password": "CorrectStudentPass123!"},
                content_type="application/json",
            )
            self.assertEqual(res_ok.status_code, 200)

        # Tracker record must be cleared
        self.assertFalse(
            LoginAttemptTracker.objects.filter(
                scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
            ).exists()
        )

        # Subsequent failure starts back at 1
        with patch("django.utils.timezone.now", return_value=base_time + timedelta(seconds=50)):
            res_fail = self.client.post(
                self.student_login_url,
                {"email": email, "password": "BadPassword"},
                content_type="application/json",
            )
            self.assertEqual(res_fail.status_code, 400)

        tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
        )
        self.assertEqual(tracker.failed_attempts, 1)

    def test_03_student_rolling_window_resets_after_5_minutes(self):
        """
        Verify that failed attempts older than 5 minutes do not accumulate into a lockout.
        """
        email = "student_secure@example.com"
        base_time = timezone.now()

        # 4 failed attempts within the first minute
        for i in range(1, 5):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(
                    self.student_login_url,
                    {"email": email, "password": "BadPassword"},
                    content_type="application/json",
                )
                self.assertEqual(res.status_code, 400)

        tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email
        )
        self.assertEqual(tracker.failed_attempts, 4)

        # 5th attempt arrives 6 minutes later (outside the 5-minute window)
        time_6_min_later = base_time + timedelta(seconds=360)
        with patch("django.utils.timezone.now", return_value=time_6_min_later):
            res = self.client.post(
                self.student_login_url,
                {"email": email, "password": "BadPassword"},
                content_type="application/json",
            )
            # Should NOT be blocked; counter resets to 1 for the new window
            self.assertEqual(res.status_code, 400)
            self.assertIn("The email address or password is incorrect", res.json()["detail"])

        tracker.refresh_from_db()
        self.assertEqual(tracker.failed_attempts, 1)
        self.assertIsNone(tracker.blocked_until)

    # ---------------------------------------------------------
    # Admin Login Security Tests
    # ---------------------------------------------------------
    def test_04_admin_login_lockout_after_5_failed_attempts(self):
        """
        Verify that 5 failed admin login attempts within 5 minutes trigger a 1-hour lockout.
        """
        username = "admin_secure"
        base_time = timezone.now()

        # 1-4 failed attempts: HTTP 400 Bad Request
        for i in range(1, 5):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(
                    self.admin_login_url,
                    {"username": username, "password": "WrongAdminPassword!"},
                    content_type="application/json",
                )
                self.assertEqual(res.status_code, 400)
                self.assertIn("Invalid administrator username or password", res.json()["detail"])

        # Tracker check
        tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_ADMIN, identifier=username
        )
        self.assertEqual(tracker.failed_attempts, 4)

        # 5th failed attempt: HTTP 403 Forbidden Lockout
        time_5th = base_time + timedelta(seconds=50)
        with patch("django.utils.timezone.now", return_value=time_5th):
            res_5th = self.client.post(
                self.admin_login_url,
                {"username": username, "password": "WrongAdminPassword!"},
                content_type="application/json",
            )
            self.assertEqual(res_5th.status_code, 403)
            self.assertIn("temporarily blocked for 1 hour", res_5th.json()["detail"])

        # 6th attempt during lockout with CORRECT credentials is blocked
        time_6th = base_time + timedelta(minutes=15)
        with patch("django.utils.timezone.now", return_value=time_6th):
            res_6th = self.client.post(
                self.admin_login_url,
                {"username": username, "password": "CorrectAdminPass123!"},
                content_type="application/json",
            )
            self.assertEqual(res_6th.status_code, 403)
            self.assertIn("temporarily blocked", res_6th.json()["detail"])

        # After 1 hour, login with correct credentials succeeds
        time_after = time_5th + timedelta(seconds=3601)
        with patch("django.utils.timezone.now", return_value=time_after):
            res_ok = self.client.post(
                self.admin_login_url,
                {"username": username, "password": "CorrectAdminPass123!"},
                content_type="application/json",
            )
            self.assertEqual(res_ok.status_code, 200)
            self.assertIn("Admin authenticated successfully", res_ok.json()["detail"])

    def test_05_admin_login_success_resets_counter(self):
        """
        Verify that successful admin login resets failed attempt tracker.
        """
        username = "admin_secure"
        base_time = timezone.now()

        # 3 failed attempts
        for i in range(1, 4):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(
                    self.admin_login_url,
                    {"username": username, "password": "BadPassword"},
                    content_type="application/json",
                )
                self.assertEqual(res.status_code, 400)

        # Successful login
        current_time = base_time + timedelta(seconds=40)
        with patch("django.utils.timezone.now", return_value=current_time):
            res_ok = self.client.post(
                self.admin_login_url,
                {"username": username, "password": "CorrectAdminPass123!"},
                content_type="application/json",
            )
            self.assertEqual(res_ok.status_code, 200)

        # Tracker is cleared
        self.assertFalse(
            LoginAttemptTracker.objects.filter(
                scope=LoginAttemptTracker.SCOPE_ADMIN, identifier=username
            ).exists()
        )

    def test_06_student_and_admin_scopes_are_isolated(self):
        """
        Verify that failed attempts in the student scope do not lock out the admin scope, and vice versa.
        """
        # User with same email in student and admin scope
        dual_email = "dual_role@englishworldacademy.com"
        dual_user = User.objects.create_user(
            username=dual_email,
            email=dual_email,
            password="CorrectDualPass123!",
            is_staff=True,
            is_superuser=False,
            first_name="Dual",
            last_name="Role",
        )
        StudentProfile.objects.create(
            user=dual_user,
            full_name="Dual Role",
            email=dual_email,
            phone="+919876543211",
        )

        base_time = timezone.now()

        # Lock out in student scope by 5 failed attempts
        for i in range(1, 6):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                self.client.post(
                    self.student_login_url,
                    {"email": dual_email, "password": "WrongPassword"},
                    content_type="application/json",
                )

        # Verify student scope is blocked
        student_tracker = LoginAttemptTracker.objects.get(
            scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=dual_email
        )
        self.assertIsNotNone(student_tracker.blocked_until)

        # Verify admin scope is NOT blocked and can login normally
        admin_login_res = self.client.post(
            self.admin_login_url,
            {"username": dual_email, "password": "CorrectDualPass123!"},
            content_type="application/json",
        )
        self.assertEqual(admin_login_res.status_code, 200)
        self.assertIn("Admin authenticated successfully", admin_login_res.json()["detail"])

    def test_11_legacy_student_login_enforces_lockout_and_resets_on_success(self):
        """
        Verify legacy student_login view enforces 5 failed attempts -> 1-hour lockout
        and clears tracker on valid login.
        """
        email = "student_secure@example.com"
        legacy_url = reverse("student_login")
        base_time = timezone.now()

        for i in range(1, 6):
            current_time = base_time + timedelta(seconds=i * 10)
            with patch("django.utils.timezone.now", return_value=current_time):
                res = self.client.post(legacy_url, {"email": email, "password": "WrongPassword!"})
            self.assertEqual(res.status_code, 200)

        tracker = LoginAttemptTracker.objects.get(scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email)
        self.assertIsNotNone(tracker.blocked_until)

        # Even with the right password during lockout, login is blocked
        with patch("django.utils.timezone.now", return_value=base_time + timedelta(minutes=10)):
            blocked_res = self.client.post(legacy_url, {"email": email, "password": "CorrectStudentPass123!"})
        self.assertEqual(blocked_res.status_code, 200)
        self.assertContains(blocked_res, "temporarily blocked")

        # After 1-hour lockout expires, valid login succeeds and resets tracker
        with patch("django.utils.timezone.now", return_value=base_time + timedelta(hours=1, minutes=5)):
            ok_res = self.client.post(legacy_url, {"email": email, "password": "CorrectStudentPass123!"})
        self.assertEqual(ok_res.status_code, 302)
        self.assertFalse(
            LoginAttemptTracker.objects.filter(scope=LoginAttemptTracker.SCOPE_STUDENT, identifier=email).exists()
        )

    def test_12_legacy_courses_view_excludes_internal_and_inactive_courses(self):
        """
        Verify legacy courses and course_detail views only expose is_active=True and is_public=True courses.
        """
        from website.models import Course

        public_course = Course.objects.create(
            name="Public Spoken English",
            category=Course.Category.SPOKEN_ENGLISH,
            description="Public course",
            duration="8 Weeks",
            fee="4500.00",
            is_active=True,
            is_public=True,
        )
        internal_course = Course.objects.create(
            name="Internal Batch Only",
            category=Course.Category.SPOKEN_ENGLISH,
            description="Internal course",
            duration="8 Weeks",
            fee="4500.00",
            is_active=True,
            is_public=False,
        )
        inactive_public = Course.objects.create(
            name="Inactive Public Course",
            category=Course.Category.SPOKEN_ENGLISH,
            description="Inactive course",
            duration="8 Weeks",
            fee="4500.00",
            is_active=False,
            is_public=True,
        )

        list_res = self.client.get(reverse("courses"))
        self.assertEqual(list_res.status_code, 200)
        self.assertContains(list_res, "Public Spoken English")
        self.assertNotContains(list_res, "Internal Batch Only")
        self.assertNotContains(list_res, "Inactive Public Course")

        self.assertEqual(self.client.get(reverse("course_detail", kwargs={"pk": public_course.id})).status_code, 200)
        self.assertEqual(self.client.get(reverse("course_detail", kwargs={"pk": internal_course.id})).status_code, 404)
        self.assertEqual(self.client.get(reverse("course_detail", kwargs={"pk": inactive_public.id})).status_code, 404)

    def test_13_use_postgres_tests_flag_selects_postgresql_backend(self):
        """
        Verify USE_POSTGRES_TESTS=True configures PostgreSQL backend during test runs.
        """
        import os
        import subprocess
        import sys

        code = (
            "import os, sys; "
            "sys.argv = ['manage.py', 'test']; "
            "os.environ['USE_POSTGRES_TESTS'] = 'True'; "
            "os.environ['DJANGO_DEBUG'] = 'True'; "
            "os.environ['DB_NAME'] = 'english_world_academy'; "
            "os.environ['DB_USER'] = 'postgres'; "
            "os.environ['DB_PASSWORD'] = 'ci_test_password'; "
            "from django.conf import settings; "
            "assert settings.DATABASES['default']['ENGINE'] == 'django.db.backends.postgresql'; "
            "print('PG_CI_DB_OK')"
        )
        env = os.environ.copy()
        env["DJANGO_SETTINGS_MODULE"] = "academy.settings"
        res = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=env)
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertIn("PG_CI_DB_OK", res.stdout)
