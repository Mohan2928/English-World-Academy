from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from rest_framework.test import APIRequestFactory

from website.models import StudentProfile
from website.permissions import (
    ROLE_ADMIN,
    ROLE_STAFF,
    ROLE_STUDENT,
    ROLE_SUPER_ADMIN,
    IsAcademyAdmin,
    IsAcademySuperAdmin,
    IsAcademySuperOrAdmin,
    get_user_role,
    is_admin_portal_user,
)

User = get_user_model()


class RBACPermissionAuditTests(TestCase):
    """
    Module 1.1 RBAC Architecture Audit Tests.
    Verifies that the 2-role system (Admin and Student, plus Public):
    1. Accurately maps users to roles.
    2. Enforces access control boundaries via DRF permission classes.
    3. Keeps the architecture open for future role expansion without rewriting view logic.
    """

    def setUp(self):
        self.factory = APIRequestFactory()

        # Groups
        self.super_admin_group, _ = Group.objects.get_or_create(name="Super Admin")
        self.admin_group, _ = Group.objects.get_or_create(name="Admin")
        self.staff_group, _ = Group.objects.get_or_create(name="Staff")

        # Super Admin
        self.super_admin_user = User.objects.create_superuser(
            username="superadmin", email="superadmin@example.com", password="SecurePassword123!"
        )

        # Admin user (via Admin group)
        self.admin_user = User.objects.create_user(
            username="academyowner", email="owner@example.com", password="SecurePassword123!"
        )
        self.admin_user.groups.add(self.admin_group)

        # Staff user (Django is_staff)
        self.staff_user = User.objects.create_user(
            username="staffmember", email="staff@example.com", password="SecurePassword123!", is_staff=True
        )

        # Student user
        self.student_user = User.objects.create_user(
            username="studentuser", email="student@example.com", password="SecurePassword123!"
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Test Learner",
            email="student@example.com",
            phone="+919876543210",
        )

        # Unprivileged plain user (no group, no profile)
        self.plain_user = User.objects.create_user(
            username="plainuser", email="plain@example.com", password="SecurePassword123!"
        )

    def test_role_identification(self):
        """Verify role resolution helper accurately distinguishes user roles."""
        self.assertEqual(get_user_role(self.super_admin_user), ROLE_SUPER_ADMIN)
        self.assertEqual(get_user_role(self.admin_user), ROLE_ADMIN)
        self.assertEqual(get_user_role(self.staff_user), ROLE_STAFF)
        self.assertEqual(get_user_role(self.student_user), ROLE_STUDENT)
        self.assertIsNone(get_user_role(self.plain_user))
        self.assertIsNone(get_user_role(None))

    def test_admin_portal_user_check(self):
        """Admin portal users must include Super Admin, Admin, and Staff only."""
        self.assertTrue(is_admin_portal_user(self.super_admin_user))
        self.assertTrue(is_admin_portal_user(self.admin_user))
        self.assertTrue(is_admin_portal_user(self.staff_user))
        self.assertFalse(is_admin_portal_user(self.student_user))
        self.assertFalse(is_admin_portal_user(self.plain_user))
        self.assertFalse(is_admin_portal_user(None))

    def test_is_academy_admin_permission_class(self):
        """IsAcademyAdmin must allow admin/staff and reject student and unauthenticated requests."""
        permission = IsAcademyAdmin()

        # Admin allowed
        req_admin = self.factory.get("/api/admin/courses/")
        req_admin.user = self.admin_user
        self.assertTrue(permission.has_permission(req_admin, None))

        # Super Admin allowed
        req_super = self.factory.get("/api/admin/courses/")
        req_super.user = self.super_admin_user
        self.assertTrue(permission.has_permission(req_super, None))

        # Staff allowed
        req_staff = self.factory.get("/api/admin/courses/")
        req_staff.user = self.staff_user
        self.assertTrue(permission.has_permission(req_staff, None))

        # Student denied
        req_student = self.factory.get("/api/admin/courses/")
        req_student.user = self.student_user
        self.assertFalse(permission.has_permission(req_student, None))

        # Plain user denied
        req_plain = self.factory.get("/api/admin/courses/")
        req_plain.user = self.plain_user
        self.assertFalse(permission.has_permission(req_plain, None))

    def test_is_academy_super_or_admin_permission_class(self):
        """IsAcademySuperOrAdmin grants access to Super Admin and Admin, excluding plain staff."""
        permission = IsAcademySuperOrAdmin()

        req_super = self.factory.get("/api/admin/sensitive/")
        req_super.user = self.super_admin_user
        self.assertTrue(permission.has_permission(req_super, None))

        req_admin = self.factory.get("/api/admin/sensitive/")
        req_admin.user = self.admin_user
        self.assertTrue(permission.has_permission(req_admin, None))

        req_staff = self.factory.get("/api/admin/sensitive/")
        req_staff.user = self.staff_user
        self.assertFalse(permission.has_permission(req_staff, None))

        req_student = self.factory.get("/api/admin/sensitive/")
        req_student.user = self.student_user
        self.assertFalse(permission.has_permission(req_student, None))

    def test_is_academy_super_admin_permission_class(self):
        """IsAcademySuperAdmin restricts access strictly to Super Admin."""
        permission = IsAcademySuperAdmin()

        req_super = self.factory.get("/api/admin/system/")
        req_super.user = self.super_admin_user
        self.assertTrue(permission.has_permission(req_super, None))

        req_admin = self.factory.get("/api/admin/system/")
        req_admin.user = self.admin_user
        self.assertFalse(permission.has_permission(req_admin, None))

        req_student = self.factory.get("/api/admin/system/")
        req_student.user = self.student_user
        self.assertFalse(permission.has_permission(req_student, None))
