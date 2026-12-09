from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse

from website.models import Course, CourseEnrollment, StudentProfile

User = get_user_model()


class AdminModule3AuditTests(TestCase):
    def setUp(self):
        self.client = Client()

        self.staff_user = User.objects.create_user(
            username="staff_module3",
            email="staff_module3@englishworldacademy.com",
            password="StaffPassword123!",
            is_staff=True,
            is_superuser=False,
        )

        self.student_user = User.objects.create_user(
            username="student_one@example.com",
            email="student_one@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Student One",
            email="student_one@example.com",
            phone="+919606612771",
        )

        self.other_student_user = User.objects.create_user(
            username="student_two@example.com",
            email="student_two@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
        )
        self.other_student_profile = StudentProfile.objects.create(
            user=self.other_student_user,
            full_name="Another Learner",
            email="student_two@example.com",
            phone="+919606612772",
        )

        self.course_a = Course.objects.create(
            name="Spoken English Pro",
            description="Active course",
            duration="3 Months",
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )
        self.course_b = Course.objects.create(
            name="IELTS Prep",
            description="Exam course",
            duration="2 Months",
            category=Course.Category.EXAM_PREPARATION,
            is_active=True,
        )

        self.enrollment_pending = CourseEnrollment.objects.create(
            student=self.student_profile,
            course=self.course_a,
            status=CourseEnrollment.Status.PENDING,
        )
        self.enrollment_approved = CourseEnrollment.objects.create(
            student=self.other_student_profile,
            course=self.course_b,
            status=CourseEnrollment.Status.APPROVED,
            admin_remarks="Initial approval",
        )

    # --- Permissions ---
    def test_01_anonymous_cannot_access_student_list(self):
        res = Client().get(reverse("api_admin_students"))
        self.assertIn(res.status_code, [401, 403])

    def test_02_student_cannot_access_admin_student_apis(self):
        self.client.force_login(self.student_user)
        res = self.client.get(reverse("api_admin_students"))
        self.assertEqual(res.status_code, 403)
        detail_res = self.client.get(reverse("api_admin_student_detail", args=[self.student_profile.id]))
        self.assertEqual(detail_res.status_code, 403)

    def test_03_anonymous_and_student_cannot_access_enrollment_apis(self):
        anon = Client()
        self.assertIn(anon.get(reverse("api_admin_enrollments")).status_code, [401, 403])
        self.assertIn(anon.get(reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id])).status_code, [401, 403])
        self.client.force_login(self.student_user)
        self.assertEqual(self.client.get(reverse("api_admin_enrollments")).status_code, 403)
        self.assertEqual(
            self.client.patch(
                reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
                {"status": "approved"},
                content_type="application/json",
            ).status_code,
            403,
        )

    # --- Student APIs ---
    def test_04_admin_can_retrieve_student_list(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_students"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("results", data)
        self.assertEqual(data["count"], 2)
        item = data["results"][0]
        for key in ("id", "full_name", "email", "phone", "registration_date", "is_active"):
            self.assertIn(key, item)

    def test_05_admin_can_search_students(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_students"), {"search": "Another"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["full_name"], "Another Learner")

        res_email = self.client.get(reverse("api_admin_students"), {"search": "student_one@"})
        self.assertEqual(res_email.json()["count"], 1)
        self.assertEqual(res_email.json()["results"][0]["email"], "student_one@example.com")

        res_phone = self.client.get(reverse("api_admin_students"), {"search": "9606612772"})
        self.assertEqual(res_phone.json()["count"], 1)
        self.assertEqual(res_phone.json()["results"][0]["full_name"], "Another Learner")

    def test_06_student_pagination_works(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_students"), {"page_size": 1})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data["results"]), 1)
        self.assertIsNotNone(data.get("next"))
        self.assertEqual(data["count"], 2)

    def test_07_admin_can_retrieve_student_details(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_student_detail", args=[self.student_profile.id]))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], self.student_profile.id)
        self.assertEqual(data["full_name"], "Student One")
        self.assertIn("enrollments", data)
        self.assertEqual(len(data["enrollments"]), 1)
        self.assertEqual(data["enrollments"][0]["course_name"], "Spoken English Pro")

    def test_08_student_detail_404(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_student_detail", args=[999999]))
        self.assertEqual(res.status_code, 404)

    def test_09_safe_student_deactivation_preserves_related_records(self):
        self.client.force_login(self.staff_user)
        enrollment_id = self.enrollment_pending.id
        profile_id = self.student_profile.id
        user_id = self.student_user.id

        res = self.client.delete(reverse("api_admin_student_detail", args=[profile_id]))
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["is_active"])

        # related records preserved
        self.assertTrue(StudentProfile.objects.filter(id=profile_id).exists())
        self.assertTrue(CourseEnrollment.objects.filter(id=enrollment_id).exists())
        self.assertEqual(CourseEnrollment.objects.get(id=enrollment_id).student_id, profile_id)
        self.student_user.refresh_from_db()
        self.assertFalse(self.student_user.is_active)
        self.assertEqual(self.student_user.id, user_id)

    # --- Enrollment APIs ---
    def test_10_admin_can_list_enrollments(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_enrollments"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 2)
        item = data["results"][0]
        for key in ("id", "student", "course", "student_name", "course_name", "enrolled_at", "status", "admin_remarks"):
            self.assertIn(key, item)

    def test_11_enrollment_filtering_and_search(self):
        self.client.force_login(self.staff_user)
        res_pending = self.client.get(reverse("api_admin_enrollments"), {"status": "pending"})
        self.assertEqual(res_pending.json()["count"], 1)
        self.assertEqual(res_pending.json()["results"][0]["status"], "pending")

        res_approved = self.client.get(reverse("api_admin_enrollments"), {"status": "approved"})
        self.assertEqual(res_approved.json()["count"], 1)

        res_search_student = self.client.get(reverse("api_admin_enrollments"), {"search": "Student One"})
        self.assertEqual(res_search_student.json()["count"], 1)

        res_search_course = self.client.get(reverse("api_admin_enrollments"), {"search": "IELTS"})
        self.assertEqual(res_search_course.json()["count"], 1)
        self.assertEqual(res_search_course.json()["results"][0]["course_name"], "IELTS Prep")

        res_search_email = self.client.get(reverse("api_admin_enrollments"), {"search": "student_two@"})
        self.assertEqual(res_search_email.json()["count"], 1)

    def test_12_enrollment_pagination(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_enrollments"), {"page_size": 1})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data["results"]), 1)
        self.assertIsNotNone(data.get("next"))
        self.assertEqual(data["count"], 2)

    def test_13_admin_can_retrieve_enrollment_detail(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["id"], self.enrollment_pending.id)
        self.assertIn("student", data)
        self.assertIn("course", data)
        self.assertEqual(data["student"]["full_name"], "Student One")
        self.assertEqual(data["course"]["name"], "Spoken English Pro")

    def test_14_admin_can_approve_enrollment(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"status": "approved"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "approved")
        self.enrollment_pending.refresh_from_db()
        self.assertEqual(self.enrollment_pending.status, CourseEnrollment.Status.APPROVED)

    def test_15_admin_can_reject_enrollment_and_save_remarks(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"status": "rejected", "admin_remarks": "Schedule conflict"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "rejected")
        self.assertEqual(data["admin_remarks"], "Schedule conflict")
        self.enrollment_pending.refresh_from_db()
        self.assertEqual(self.enrollment_pending.status, CourseEnrollment.Status.REJECTED)
        self.assertEqual(self.enrollment_pending.admin_remarks, "Schedule conflict")

    def test_16_admin_can_update_remarks_only(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_approved.id]),
            {"admin_remarks": "Updated note"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["admin_remarks"], "Updated note")
        self.assertEqual(res.json()["status"], "approved")

    def test_17_invalid_status_rejected(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"status": "invalid_state"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.enrollment_pending.refresh_from_db()
        self.assertEqual(self.enrollment_pending.status, CourseEnrollment.Status.PENDING)

    def test_18_non_admin_cannot_modify_enrollment_status(self):
        self.client.force_login(self.student_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"status": "approved"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 403)
        self.enrollment_pending.refresh_from_db()
        self.assertEqual(self.enrollment_pending.status, CourseEnrollment.Status.PENDING)

    def test_19_missing_enrollment_returns_404(self):
        self.client.force_login(self.staff_user)
        res_get = self.client.get(reverse("api_admin_enrollment_detail", args=[999999]))
        self.assertEqual(res_get.status_code, 404)
        res_patch = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[999999]),
            {"status": "approved"},
            content_type="application/json",
        )
        self.assertEqual(res_patch.status_code, 404)

    def test_20_deactivation_does_not_delete_courses_or_other_students(self):
        self.client.force_login(self.staff_user)
        res = self.client.delete(reverse("api_admin_student_detail", args=[self.student_profile.id]))
        self.assertEqual(res.status_code, 200)
        self.assertTrue(Course.objects.filter(id=self.course_a.id).exists())
        self.assertTrue(Course.objects.filter(id=self.course_b.id).exists())
        self.assertTrue(StudentProfile.objects.filter(id=self.other_student_profile.id).exists())
        self.assertTrue(CourseEnrollment.objects.filter(id=self.enrollment_approved.id).exists())
        self.other_student_user.refresh_from_db()
        self.assertTrue(self.other_student_user.is_active)

    def test_21_filter_active_and_inactive_students(self):
        self.client.force_login(self.staff_user)
        # Deactivate student_user
        self.student_user.is_active = False
        self.student_user.save()

        res_active = self.client.get(reverse("api_admin_students"), {"is_active": "true"})
        self.assertEqual(res_active.status_code, 200)
        self.assertEqual(res_active.json()["count"], 1)
        self.assertEqual(res_active.json()["results"][0]["id"], self.other_student_profile.id)

        res_inactive = self.client.get(reverse("api_admin_students"), {"is_active": "false"})
        self.assertEqual(res_inactive.status_code, 200)
        self.assertEqual(res_inactive.json()["count"], 1)
        self.assertEqual(res_inactive.json()["results"][0]["id"], self.student_profile.id)

    def test_22_admin_can_deactivate_and_reactivate_student_accounts(self):
        self.client.force_login(self.staff_user)
        # Deactivate via PATCH
        res_deact = self.client.patch(
            reverse("api_admin_student_detail", args=[self.student_profile.id]),
            {"is_active": False},
            content_type="application/json",
        )
        self.assertEqual(res_deact.status_code, 200)
        self.student_user.refresh_from_db()
        self.assertFalse(self.student_user.is_active)

        # Reactivate via PATCH
        res_react = self.client.patch(
            reverse("api_admin_student_detail", args=[self.student_profile.id]),
            {"is_active": True},
            content_type="application/json",
        )
        self.assertEqual(res_react.status_code, 200)
        self.student_user.refresh_from_db()
        self.assertTrue(self.student_user.is_active)

    def test_23_invalid_is_active_values_return_400(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_student_detail", args=[self.student_profile.id]),
            {"is_active": "invalid_string"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("is_active", res.json())

    def test_24_admin_cannot_deactivate_own_account(self):
        self.client.force_login(self.staff_user)
        staff_profile = StudentProfile.objects.create(
            user=self.staff_user,
            full_name="Staff Officer",
            email="staff_module3@englishworldacademy.com",
            phone="+919606612770",
        )
        res = self.client.patch(
            reverse("api_admin_student_detail", args=[staff_profile.id]),
            {"is_active": False},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("cannot deactivate your own account", res.json()["detail"])
        self.staff_user.refresh_from_db()
        self.assertTrue(self.staff_user.is_active)

    def test_25_admin_cannot_deactivate_superuser_account(self):
        self.client.force_login(self.staff_user)
        super_user = User.objects.create_superuser(
            username="super_test",
            email="super_test@example.com",
            password="Password123!",
        )
        super_profile = StudentProfile.objects.create(
            user=super_user,
            full_name="Super Officer",
            email="super_test@example.com",
            phone="+919606612773",
        )
        res = self.client.patch(
            reverse("api_admin_student_detail", args=[super_profile.id]),
            {"is_active": False},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("Superuser accounts cannot be deactivated", res.json()["detail"])
        super_user.refresh_from_db()
        self.assertTrue(super_user.is_active)

    def test_26_filter_enrollments_by_course_id(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_enrollments"), {"course": self.course_a.id})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["count"], 1)
        self.assertEqual(res.json()["results"][0]["course_name"], "Spoken English Pro")

    def test_27_invalid_course_id_returns_400(self):
        self.client.force_login(self.staff_user)
        res_str = self.client.get(reverse("api_admin_enrollments"), {"course": "invalid_course"})
        self.assertEqual(res_str.status_code, 400)
        self.assertIn("Invalid course ID", res_str.json()["detail"])

        res_neg = self.client.get(reverse("api_admin_enrollments"), {"course": "-3"})
        self.assertEqual(res_neg.status_code, 400)
        self.assertIn("Invalid course ID", res_neg.json()["detail"])

    def test_28_remarks_exceeding_1000_chars_rejected(self):
        self.client.force_login(self.staff_user)
        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"admin_remarks": "X" * 1001},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("admin_remarks", res.json())

    def test_29_audit_log_recorded_on_enrollment_update(self):
        from website.models import AuditLog
        self.client.force_login(self.staff_user)
        initial_count = AuditLog.objects.count()

        res = self.client.patch(
            reverse("api_admin_enrollment_detail", args=[self.enrollment_pending.id]),
            {"status": "approved", "admin_remarks": "Verified"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(AuditLog.objects.count(), initial_count + 1)
        log = AuditLog.objects.latest("created_at")
        self.assertEqual(log.action, AuditLog.Action.ENROLLMENT_APPROVED)
        self.assertEqual(log.target_id, str(self.enrollment_pending.id))

    def test_30_state_changing_requests_enforce_csrf(self):
        csrf_client = Client(enforce_csrf_checks=True)
        csrf_client.force_login(self.staff_user)

        # PATCH without CSRF header should return 403
        patch_res = csrf_client.patch(
            reverse("api_admin_student_detail", args=[self.student_profile.id]),
            {"is_active": False},
            content_type="application/json",
        )
        self.assertEqual(patch_res.status_code, 403)

        delete_res = csrf_client.delete(
            reverse("api_admin_student_detail", args=[self.student_profile.id])
        )
        self.assertEqual(delete_res.status_code, 403)

    def test_31_public_and_student_apis_never_expose_course_fee(self):
        # 1. Public list
        res_list = self.client.get(reverse("api_courses"))
        self.assertEqual(res_list.status_code, 200)
        for c in res_list.json():
            self.assertNotIn("fee", c)

        # 2. Public detail
        res_detail = self.client.get(reverse("api_course_detail", args=[self.course_a.id]))
        self.assertEqual(res_detail.status_code, 200)
        self.assertNotIn("fee", res_detail.json())

    def test_32_admin_apis_preserve_authorized_course_fee(self):
        super_admin = User.objects.create_superuser(
            username="super_fee_admin",
            email="super_fee@example.com",
            password="SuperPassword123!",
        )
        self.client.force_login(super_admin)
        # Set a fee on course_a
        self.course_a.fee = "3500.00"
        self.course_a.save()

        res = self.client.get(reverse("api_admin_course_detail", args=[self.course_a.id]))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("fee", data)
        self.assertEqual(str(data["fee"]), "3500.00")

    def test_33_pagination_custom_and_capped(self):
        self.client.force_login(self.staff_user)
        # Custom page size
        res = self.client.get(reverse("api_admin_students"), {"page_size": 1})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.json()["results"]), 1)

        # Capped page size (e.g. 500)
        res_capped = self.client.get(reverse("api_admin_students"), {"page_size": 500})
        self.assertEqual(res_capped.status_code, 200)
        self.assertIn("results", res_capped.json())

    def test_34_invalid_page_number_handled(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_students"), {"page": 9999})
        self.assertEqual(res.status_code, 404)

    def test_35_invalid_page_size_handled(self):
        self.client.force_login(self.staff_user)
        res = self.client.get(reverse("api_admin_students"), {"page_size": "not_a_number"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["count"], 2)
