import json
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import Client, TestCase
from django.urls import reverse

from website.models import AuditLog, Course, CourseEnrollment, StudentAccountSecurity, StudentProfile

User = get_user_model()


class Phase2SecurityTests(TestCase):
    def setUp(self):
        self.client = Client()

        # Admin roles
        self.superuser = User.objects.create_superuser(
            username="superadmin", email="super@example.com", password="SuperPass!12345"
        )
        self.admin_user = User.objects.create_user(
            username="adminuser", email="admin@example.com", password="AdminPass!12345", is_staff=True
        )
        Group.objects.get_or_create(name="Admin")[0].user_set.add(self.admin_user)

        self.staff_user = User.objects.create_user(
            username="staffuser", email="staff@example.com", password="StaffPass!12345", is_staff=True
        )
        Group.objects.get_or_create(name="Staff")[0].user_set.add(self.staff_user)

        self.student_user = User.objects.create_user(
            username="student@example.com", email="student@example.com", password="TempPass!12345"
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user, full_name="Student One", email="student@example.com", phone="+919606612771"
        )
        self.student_security = StudentAccountSecurity.objects.create(
            student=self.student_profile, must_change_password=True
        )

        self.course = Course.objects.create(
            name="Phase 2 Course", description="d", duration="1m",
            category=Course.Category.SPOKEN_ENGLISH, is_public=True, is_active=True, fee="1234.56"
        )

    def auth_student(self, password="TempPass!12345"):
        c = Client()
        ok = c.login(username="student@example.com", password=password)
        self.assertTrue(ok)
        return c

    # --- Mandatory first-login password change (backend enforced) ---
    def test_student_blocked_before_password_change_and_allowed_after(self):
        c = self.auth_student()
        # blocked endpoints
        self.assertEqual(c.get(reverse("api_student_me")).status_code, 403)
        self.assertEqual(c.patch(reverse("api_student_me"), json.dumps({"full_name": "X"}), content_type="application/json").status_code, 403)
        self.assertEqual(c.get(reverse("api_student_enrollments")).status_code, 403)
        self.assertEqual(c.post(reverse("api_course_enroll", args=[self.course.id]), json.dumps({"course": self.course.id}), content_type="application/json").status_code, 403)
        # password status allowed
        ps = c.get(reverse("api_student_password_status"))
        self.assertEqual(ps.status_code, 200)
        self.assertTrue(ps.json()["must_change_password"])
        # change password requires CSRF in normal flow but test client default ok for session auth? enforce_csrf not on this API; use csrf client
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.login(username="student@example.com", password="TempPass!12345")
        token = csrf_client.get(reverse("api_csrf")).cookies["csrftoken"].value
        res = csrf_client.post(
            reverse("api_student_change_password"),
            json.dumps({"current_password": "TempPass!12345", "new_password": "NewStrongPass!123", "confirm_password": "NewStrongPass!123", "agree_terms": True}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["must_change_password"])
        self.student_security.refresh_from_db()
        self.assertFalse(self.student_security.must_change_password)
        # after change: access restored
        self.assertEqual(csrf_client.get(reverse("api_student_me")).status_code, 200)
        self.assertEqual(csrf_client.get(reverse("api_student_enrollments")).status_code, 200)

    # --- RBAC & unauthorized access ---
    def test_student_provisioning_requires_admin_or_super_admin(self):
        # staff denied
        self.client.force_login(self.staff_user)
        res = self.client.post(reverse("api_admin_students"), json.dumps({"full_name": "New S", "email": "new@example.com", "phone": "+919111111111"}), content_type="application/json")
        self.assertEqual(res.status_code, 403)
        # student denied
        self.client.force_login(self.student_user)
        res2 = self.client.post(reverse("api_admin_students"), json.dumps({"full_name": "New S2", "email": "new2@example.com", "phone": "+919222222222"}), content_type="application/json")
        self.assertEqual(res2.status_code, 403)

    def test_audit_log_access_restricted_to_super_admin_only(self):
        # admin, staff, students, and anonymous denied
        self.client.force_login(self.admin_user)
        self.assertEqual(self.client.get(reverse("api_admin_audit_logs")).status_code, 403)
        self.client.force_login(self.staff_user)
        self.assertEqual(self.client.get(reverse("api_admin_audit_logs")).status_code, 403)
        self.client.force_login(self.student_user)
        self.assertEqual(self.client.get(reverse("api_admin_audit_logs")).status_code, 403)
        anon = Client()
        self.assertIn(anon.get(reverse("api_admin_audit_logs")).status_code, [401, 403])
        # super admin allowed
        self.client.force_login(self.superuser)
        self.assertEqual(self.client.get(reverse("api_admin_audit_logs")).status_code, 200)

    def test_admin_course_fee_endpoint_restricted(self):
        # staff denied (super/admin only)
        self.client.force_login(self.staff_user)
        self.assertEqual(self.client.get(reverse("api_admin_courses")).status_code, 403)
        # admin allowed
        self.client.force_login(self.admin_user)
        res = self.client.get(reverse("api_admin_courses"))
        self.assertEqual(res.status_code, 200)
        self.assertIn("fee", res.json()[0])
        # public never sees fee
        pub = Client().get(reverse("api_courses"))
        self.assertEqual(pub.status_code, 200)
        self.assertNotIn("fee", pub.json()[0])

    # --- Audit logging & temp password safety ---
    def test_student_provisioning_creates_audit_and_one_time_password(self):
        self.client.force_login(self.superuser)
        payload = {"full_name": "Provisioned", "email": "prov@example.com", "phone": "+919333333333"}
        res = self.client.post(reverse("api_admin_students"), json.dumps(payload), content_type="application/json")
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertIn("temporary_password", data)
        self.assertTrue(data["must_change_password"])
        # password not stored in audit metadata/summary
        log = AuditLog.objects.filter(action=AuditLog.Action.STUDENT_CREATED, target_type="student_profile").latest("created_at")
        dumped = json.dumps({"summary": log.summary, "metadata": log.metadata})
        self.assertNotIn(data["temporary_password"], dumped)
        self.assertNotIn("password", dumped.lower().replace('"must_change_password": true', ""))
        # created student must change password
        prof = StudentProfile.objects.get(email="prov@example.com")
        self.assertTrue(prof.security.must_change_password)

    def test_enrollment_decision_creates_audit(self):
        enr = CourseEnrollment.objects.create(student=self.student_profile, course=self.course)
        self.client.force_login(self.admin_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[enr.id]),
            json.dumps({"status": "approved", "admin_remarks": "ok"}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action=AuditLog.Action.ENROLLMENT_APPROVED, target_id=str(enr.id)).exists())

    def test_public_registration_disabled_api(self):
        res = Client().post(reverse("api_student_register"), json.dumps({"email": "x@x.com"}), content_type="application/json")
        self.assertEqual(res.status_code, 403)
