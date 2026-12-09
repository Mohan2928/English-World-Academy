from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from website.models import StudentProfile

User = get_user_model()


class AdminAuthRBACAuditTests(TestCase):
    def setUp(self):
        self.client = Client()

        # 1. Staff Admin User
        self.staff_user = User.objects.create_user(
            username="staff_manager",
            email="staff@englishworldacademy.com",
            password="StaffPassword123!",
            is_staff=True,
            is_superuser=False,
            first_name="Staff",
            last_name="Manager",
        )

        # 2. Superuser Admin
        self.super_user = User.objects.create_superuser(
            username="director_admin",
            email="director@englishworldacademy.com",
            password="DirectorSuperPass123!",
            first_name="Director",
            last_name="Pujara",
        )

        # 3. Regular Student User (Non-staff)
        self.student_user = User.objects.create_user(
            username="regular_student@example.com",
            email="regular_student@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
            first_name="Regular",
            last_name="Student",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Regular Student",
            email="regular_student@example.com",
            phone="+919606612772",
        )

    # 1. Test successful staff and superuser login
    def test_01_staff_and_superuser_login(self):
        # Staff Login by username
        staff_res = self.client.post(
            reverse("api_admin_login"),
            {"username": "staff_manager", "password": "StaffPassword123!"},
            content_type="application/json",
        )
        self.assertEqual(staff_res.status_code, 200)
        staff_data = staff_res.json()
        self.assertIn("Admin authenticated successfully", staff_data["detail"])
        self.assertTrue(staff_data["admin"]["is_staff"])
        self.assertFalse(staff_data["admin"]["is_superuser"])
        self.assertIn("sessionid", self.client.cookies)

        # Superuser Login by email
        self.client.logout()
        super_res = self.client.post(
            reverse("api_admin_login"),
            {"username": "director@englishworldacademy.com", "password": "DirectorSuperPass123!"},
            content_type="application/json",
        )
        self.assertEqual(super_res.status_code, 200)
        super_data = super_res.json()
        self.assertTrue(super_data["admin"]["is_superuser"])

    # 2. Test that student accounts cannot access admin APIs
    def test_02_student_accounts_cannot_access_admin_apis(self):
        # Attempt admin login with valid student credentials -> MUST be 403 Forbidden
        student_admin_login = self.client.post(
            reverse("api_admin_login"),
            {"username": "regular_student@example.com", "password": "StudentPass123!"},
            content_type="application/json",
        )
        self.assertEqual(student_admin_login.status_code, 403)
        self.assertIn("Administrator privileges required", student_admin_login.json()["detail"])

        # Authenticate student normally through student login
        student_res = self.client.post(
            reverse("api_student_login"),
            {"email": "regular_student@example.com", "password": "StudentPass123!"},
            content_type="application/json",
        )
        self.assertEqual(student_res.status_code, 200)

        # Now active session belongs to student; attempt to access admin endpoints
        me_res = self.client.get(reverse("api_admin_me"))
        self.assertEqual(me_res.status_code, 403)

        logout_admin_res = self.client.post(reverse("api_admin_logout"))
        self.assertEqual(logout_admin_res.status_code, 403)

    # 3. Test that unauthenticated users cannot access admin APIs
    def test_03_unauthenticated_users_cannot_access_admin_apis(self):
        unauthed_client = Client()

        me_res = unauthed_client.get(reverse("api_admin_me"))
        self.assertIn(me_res.status_code, [401, 403])

        logout_res = unauthed_client.post(reverse("api_admin_logout"))
        self.assertIn(logout_res.status_code, [401, 403])

    # 4. Test admin session persistence and logout
    def test_04_admin_session_persistence_and_logout(self):
        self.client.post(
            reverse("api_admin_login"),
            {"username": "staff_manager", "password": "StaffPassword123!"},
            content_type="application/json",
        )

        # Verify session persists across multiple requests
        for _ in range(3):
            me_res = self.client.get(reverse("api_admin_me"))
            self.assertEqual(me_res.status_code, 200)
            self.assertEqual(me_res.json()["username"], "staff_manager")

        # Admin Logout
        logout_res = self.client.post(reverse("api_admin_logout"))
        self.assertEqual(logout_res.status_code, 200)

        # Session must be terminated
        after_logout = self.client.get(reverse("api_admin_me"))
        self.assertIn(after_logout.status_code, [401, 403])

    # 5. Test CSRF protection on admin login
    def test_05_csrf_protection_on_admin_login(self):
        csrf_client = Client(enforce_csrf_checks=True)

        # Fetch CSRF cookie
        csrf_res = csrf_client.get(reverse("api_csrf"))
        self.assertEqual(csrf_res.status_code, 200)
        token = csrf_client.cookies["csrftoken"].value

        # Attempt login without CSRF header -> 403 Forbidden
        no_csrf_res = csrf_client.post(
            reverse("api_admin_login"),
            {"username": "staff_manager", "password": "StaffPassword123!"},
            content_type="application/json",
        )
        self.assertEqual(no_csrf_res.status_code, 403)

        # Attempt login with X-CSRFToken header -> 200 OK
        with_csrf_res = csrf_client.post(
            reverse("api_admin_login"),
            {"username": "staff_manager", "password": "StaffPassword123!"},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(with_csrf_res.status_code, 200)
        self.assertIn("sessionid", csrf_client.cookies)

    # 6. Test lightweight /api/auth/status/ endpoint (no PII, accurate roles, no 403 for anon)
    def test_06_auth_session_status_endpoint(self):
        status_url = reverse("api_auth_status")

        # Anonymous visitor gets 200 {authenticated: False, role: None}
        anon_res = self.client.get(status_url)
        self.assertEqual(anon_res.status_code, 200)
        self.assertEqual(anon_res.json(), {"authenticated": False, "role": None})

        # Authenticated student gets role=student and zero PII
        self.client.force_login(self.student_user)
        stu_res = self.client.get(status_url)
        self.assertEqual(stu_res.status_code, 200)
        stu_data = stu_res.json()
        self.assertTrue(stu_data["authenticated"])
        self.assertEqual(stu_data["role"], "student")
        self.assertNotIn("email", stu_data)
        self.assertNotIn("phone", stu_data)
        self.assertNotIn("username", stu_data)

        # Authenticated staff/admin gets admin role
        self.client.force_login(self.staff_user)
        adm_res = self.client.get(status_url)
        self.assertEqual(adm_res.status_code, 200)
        adm_data = adm_res.json()
        self.assertTrue(adm_data["authenticated"])
        self.assertIn(adm_data["role"], ("staff", "admin", "super_admin"))
        self.assertNotIn("email", adm_data)
        self.assertNotIn("username", adm_data)

    # 7. Admin Password Recovery (Generic Response, Token Security, Expiry, Session Invalidation, Audit)
    def test_07_admin_password_recovery_flow_and_security(self):
        from django.core import mail
        from django.test import override_settings
        from urllib.parse import urlparse, parse_qs
        from .models import AuditLog

        req_url = reverse("api_admin_password_reset")
        confirm_url = reverse("api_admin_password_reset_confirm")

        # Ensure staff_user has a unique email and an existing active session before reset request
        self.staff_user.email = "staff_reset@academy.local"
        self.staff_user.save(update_fields=["email"])
        old_session_client = self.client.__class__()
        old_session_client.force_login(self.staff_user)
        self.assertEqual(old_session_client.get(reverse("api_admin_me")).status_code, 200)

        # 7a. Unknown email & student email return generic 200 and send ZERO emails
        mail.outbox.clear()
        unk_res = self.client.post(req_url, {"email": "nobody@academy.local"}, format="json")
        stu_res = self.client.post(req_url, {"email": self.student_user.email}, format="json")
        self.assertEqual(unk_res.status_code, 200)
        self.assertEqual(stu_res.status_code, 200)
        self.assertEqual(unk_res.json()["detail"], stu_res.json()["detail"])
        self.assertEqual(len(mail.outbox), 0)

        # 7b. Valid admin email sends 1 reset email with uid & token
        adm_req = self.client.post(req_url, {"email": self.staff_user.email}, format="json")
        self.assertEqual(adm_req.status_code, 200)
        self.assertEqual(adm_req.json()["detail"], unk_res.json()["detail"])
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        reset_link = next(line.strip() for line in body.splitlines() if "/admin-portal/reset-password?" in line)
        qs = parse_qs(urlparse(reset_link).query)
        uid = qs["uid"][0]
        token = qs["token"][0]

        # 7c. Invalid / tampered / expired tokens are rejected (400)
        bad_token = self.client.post(
            confirm_url,
            {"uid": uid, "token": "tampered-token", "new_password": "NewStrongPassword!99", "confirm_password": "NewStrongPassword!99"},
            format="json",
        )
        self.assertEqual(bad_token.status_code, 400)

        with override_settings(PASSWORD_RESET_TIMEOUT=-1):
            expired_res = self.client.post(
                confirm_url,
                {"uid": uid, "token": token, "new_password": "NewStrongPassword!99", "confirm_password": "NewStrongPassword!99"},
                format="json",
            )
            self.assertEqual(expired_res.status_code, 400)

        # 7d. Weak password rejected by Django validators
        from django.core.cache import cache
        cache.clear()
        weak_res = self.client.post(
            confirm_url,
            {"uid": uid, "token": token, "new_password": "123", "confirm_password": "123"},
            format="json",
        )
        self.assertEqual(weak_res.status_code, 400)

        # 7e. Confirm valid reset (old_session_client was logged in before token generation)
        ok_res = self.client.post(
            confirm_url,
            {"uid": uid, "token": token, "new_password": "NewStrongPassword!99", "confirm_password": "NewStrongPassword!99"},
            format="json",
        )
        self.assertEqual(ok_res.status_code, 200)

        # Old session must be invalidated
        self.assertIn(old_session_client.get(reverse("api_admin_me")).status_code, [401, 403])

        # Reusing the same token must fail (single-use)
        reuse_res = self.client.post(
            confirm_url,
            {"uid": uid, "token": token, "new_password": "AnotherStrongPassword!99", "confirm_password": "AnotherStrongPassword!99"},
            format="json",
        )
        self.assertEqual(reuse_res.status_code, 400)

        # Audit log recorded without storing password or token
        audit = AuditLog.objects.filter(action="admin_password_reset_completed", target_id=str(self.staff_user.pk)).first()
        self.assertIsNotNone(audit)
        self.assertNotIn("NewStrongPassword!99", str(audit.metadata))
        self.assertNotIn(token, str(audit.metadata))

    # 8. Admin-Managed Student Password Reset & Role Separation
    def test_08_admin_managed_student_password_reset_and_csrf(self):
        from .models import AuditLog, StudentAccountSecurity, StudentProfile

        student_profile = StudentProfile.objects.get(user=self.student_user)
        StudentAccountSecurity.objects.update_or_create(student=student_profile, defaults={"must_change_password": False, "agreed_to_terms": True})

        reset_url = reverse("api_admin_student_reset_password", kwargs={"pk": student_profile.id})

        # Student cannot call admin student reset endpoint (403)
        self.client.force_login(self.student_user)
        self.assertEqual(self.client.post(reset_url, {}, format="json").status_code, 403)

        # CSRF check on admin password reset request
        csrf_client = Client(enforce_csrf_checks=True)
        self.assertEqual(
            csrf_client.post(reverse("api_admin_password_reset"), {"email": "x@y.com"}, content_type="application/json").status_code,
            403,
        )

        # Existing student session before admin reset
        stu_session = self.client.__class__()
        stu_session.force_login(self.student_user)
        self.assertEqual(stu_session.get(reverse("api_student_me")).status_code, 200)

        # Admin resets student password -> temp password returned once, must_change_password=True, old session invalidated
        self.client.force_login(self.staff_user)
        res = self.client.post(reset_url, {}, format="json")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        temp_pw = data["temporary_password"]
        self.assertTrue(len(temp_pw) >= 12)
        self.assertTrue(data["must_change_password"])

        student_profile.refresh_from_db()
        self.assertTrue(student_profile.security.must_change_password)
        self.assertIn(stu_session.get(reverse("api_student_me")).status_code, [401, 403])

        # Audit log must never store temporary_password
        audit = AuditLog.objects.filter(action="student_password_reset_by_admin", target_id=str(student_profile.id)).first()
        self.assertIsNotNone(audit)
        self.assertNotIn(temp_pw, str(audit.metadata))
        self.assertNotIn(temp_pw, audit.summary)

        # Student logs in with temporary password -> must_change_password=True
        self.client.logout()
        login_res = self.client.post(
            reverse("api_student_login"),
            {"email": self.student_user.email, "password": temp_pw},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertTrue(login_res.json()["must_change_password"])

    # 9. Admin password reset rate limiting (5/hour -> 429 on 6th request)
    def test_09_admin_password_reset_rate_limit(self):
        from django.core.cache import cache
        cache.clear()
        req_url = reverse("api_admin_password_reset")
        for _ in range(5):
            r = self.client.post(req_url, {"email": "rate@academy.local"}, format="json")
            self.assertEqual(r.status_code, 200)
        sixth = self.client.post(req_url, {"email": "rate@academy.local"}, format="json")
        self.assertEqual(sixth.status_code, 429)
