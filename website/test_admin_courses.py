import io
from decimal import Decimal
from PIL import Image
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse

from website.models import AuditLog, Course, CourseEnrollment, StudentProfile

User = get_user_model()


def create_test_image():
    file = io.BytesIO()
    image = Image.new("RGBA", size=(50, 50), color=(256, 0, 0))
    image.save(file, "png")
    file.name = "test_course.png"
    file.seek(0)
    return SimpleUploadedFile("test_course.png", file.read(), content_type="image/png")


class AdminCourseManagementTests(TestCase):
    def setUp(self):
        self.client = Client()

        # Admin user (superuser)
        self.admin_user = User.objects.create_superuser(
            username="course_admin",
            email="admin@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=True,
        )

        # Non-admin student user
        self.student_user = User.objects.create_user(
            username="student_tester@example.com",
            email="student_tester@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Student Tester",
            email="student_tester@example.com",
            phone="+919876543210",
        )

        # Pre-existing test course
        self.existing_course = Course.objects.create(
            name="Spoken English Mastery",
            description="Intensive spoken English communication program.",
            duration="90 Days",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )

    # 1. Admin can list courses and sees the fee
    def test_01_admin_can_list_courses_with_fees(self):
        self.client.force_login(self.admin_user)
        response = self.client.get(reverse("api_admin_courses"))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIsInstance(data, list)
        self.assertGreaterEqual(len(data), 1)

        course_item = next((c for c in data if c["id"] == self.existing_course.id), None)
        self.assertIsNotNone(course_item)
        self.assertEqual(course_item["name"], "Spoken English Mastery")
        self.assertEqual(course_item["fee"], "4500.00")
        self.assertIn("enrolled_count", course_item)

    # 2. Non-admin users cannot access admin courses API
    def test_02_public_and_student_cannot_access_admin_courses(self):
        # Unauthenticated
        unauthed_client = Client()
        res_unauthed = unauthed_client.get(reverse("api_admin_courses"))
        self.assertIn(res_unauthed.status_code, [401, 403])

        # Authenticated as standard student
        self.client.force_login(self.student_user)
        res_student = self.client.get(reverse("api_admin_courses"))
        self.assertEqual(res_student.status_code, 403)

    # 3. Public courses API does NOT leak Course.fee
    def test_03_public_course_api_does_not_expose_fee(self):
        unauthed_client = Client()
        res = unauthed_client.get(reverse("api_courses"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIsInstance(data, list)
        for course in data:
            self.assertNotIn("fee", course, "Security violation: Course.fee leaked in public course API!")

    # 4. Admin can create course with fee and image upload
    def test_04_admin_can_create_course_with_fee_and_image(self):
        self.client.force_login(self.admin_user)
        test_img = create_test_image()
        payload = {
            "name": "IELTS Academic Preparation",
            "description": "Comprehensive IELTS training targeting Band 8+.",
            "duration": "60 Days",
            "fee": "7500.00",
            "category": "exam",
            "is_active": "true",
            "image": test_img,
        }
        response = self.client.post(reverse("api_admin_courses"), data=payload)
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["name"], "IELTS Academic Preparation")
        self.assertEqual(data["fee"], "7500.00")
        self.assertEqual(data["category"], "exam")
        self.assertTrue(data["is_active"])
        self.assertIsNotNone(data["image"])

        # Check AuditLog
        log_entry = AuditLog.objects.filter(action=AuditLog.Action.COURSE_CREATED, target_id=str(data["id"])).first()
        self.assertIsNotNone(log_entry)
        self.assertEqual(log_entry.actor, self.admin_user)

    # 5. Admin can update course details and fee
    def test_05_admin_can_update_course(self):
        self.client.force_login(self.admin_user)
        url = reverse("api_admin_course_detail", kwargs={"pk": self.existing_course.id})
        update_payload = {
            "name": "Spoken English Mastery (Advanced)",
            "fee": "5200.00",
            "duration": "120 Days",
        }
        response = self.client.patch(url, data=update_payload, content_type="application/json")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["name"], "Spoken English Mastery (Advanced)")
        self.assertEqual(data["fee"], "5200.00")
        self.assertEqual(data["duration"], "120 Days")

        self.existing_course.refresh_from_db()
        self.assertEqual(self.existing_course.name, "Spoken English Mastery (Advanced)")
        self.assertEqual(self.existing_course.fee, Decimal("5200.00"))

        # Verify audit log
        log_entry = AuditLog.objects.filter(action=AuditLog.Action.COURSE_UPDATED, target_id=str(self.existing_course.id)).first()
        self.assertIsNotNone(log_entry)

    # 6. Course validation rejects negative fee or blank name
    def test_06_course_validation(self):
        self.client.force_login(self.admin_user)

        # Blank name
        res_blank = self.client.post(
            reverse("api_admin_courses"),
            data={"name": "   ", "description": "test", "duration": "30 days", "category": "spoken"},
            content_type="application/json",
        )
        self.assertEqual(res_blank.status_code, 400)

        # Negative fee
        res_neg = self.client.post(
            reverse("api_admin_courses"),
            data={"name": "Valid Course", "description": "test", "duration": "30 days", "category": "spoken", "fee": "-500"},
            content_type="application/json",
        )
        self.assertEqual(res_neg.status_code, 400)

        # Invalid category
        res_cat = self.client.post(
            reverse("api_admin_courses"),
            data={"name": "Valid Course", "description": "test", "duration": "30 days", "category": "non_existent_category"},
            content_type="application/json",
        )
        self.assertEqual(res_cat.status_code, 400)

    # 7. Safe deactivation when enrollments exist
    def test_07_course_safe_deactivation_when_enrollment_exists(self):
        self.client.force_login(self.admin_user)
        # Create an enrollment for this course
        CourseEnrollment.objects.create(
            student=self.student_profile,
            course=self.existing_course,
            status=CourseEnrollment.Status.APPROVED,
        )

        url = reverse("api_admin_course_detail", kwargs={"pk": self.existing_course.id})
        del_res = self.client.delete(url)
        self.assertEqual(del_res.status_code, 200)
        del_data = del_res.json()
        self.assertEqual(del_data["action"], "deactivated")

        # Verify course is still in DB, but inactive
        self.existing_course.refresh_from_db()
        self.assertFalse(self.existing_course.is_active)

        # Verify enrollment is still intact
        self.assertTrue(CourseEnrollment.objects.filter(course=self.existing_course).exists())

        # Verify audit log
        log_entry = AuditLog.objects.filter(action=AuditLog.Action.COURSE_DEACTIVATED, target_id=str(self.existing_course.id)).first()
        self.assertIsNotNone(log_entry)

    # 8. Hard delete when zero enrollments exist
    def test_08_course_hard_delete_when_zero_enrollments(self):
        self.client.force_login(self.admin_user)
        orphan_course = Course.objects.create(
            name="Temporary Draft Course",
            description="No one is enrolled.",
            duration="15 Days",
            category=Course.Category.COMMUNICATION,
            is_active=True,
        )
        course_id = orphan_course.id
        url = reverse("api_admin_course_detail", kwargs={"pk": course_id})
        del_res = self.client.delete(url)
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(del_res.json()["action"], "deleted")

        # Verify permanently deleted
        self.assertFalse(Course.objects.filter(id=course_id).exists())

        # Verify audit log
        log_entry = AuditLog.objects.filter(action=AuditLog.Action.COURSE_DELETED, target_id=str(course_id)).first()
        self.assertIsNotNone(log_entry)

    # 9. Status toggle activates / deactivates course
    def test_09_course_status_toggle(self):
        self.client.force_login(self.admin_user)
        url = reverse("api_admin_course_detail", kwargs={"pk": self.existing_course.id})

        # Deactivate
        patch_res = self.client.patch(url, data={"is_active": False}, content_type="application/json")
        self.assertEqual(patch_res.status_code, 200)
        self.assertFalse(patch_res.json()["is_active"])
        self.existing_course.refresh_from_db()
        self.assertFalse(self.existing_course.is_active)

        # Reactivate
        patch_res2 = self.client.patch(url, data={"is_active": True}, content_type="application/json")
        self.assertEqual(patch_res2.status_code, 200)
        self.assertTrue(patch_res2.json()["is_active"])
        self.existing_course.refresh_from_db()
        self.assertTrue(self.existing_course.is_active)

    # 10. Public Catalog vs Internal Student Learning Course Separation
    def test_10_public_and_internal_course_separation_and_learning_access(self):
        from django.contrib.auth import get_user_model
        from .models import GrammarLesson, AssessmentQuiz, CourseMaterial, StudentAccountSecurity, StudentProfile

        User = get_user_model()
        StudentAccountSecurity.objects.update_or_create(
            student=self.student_profile,
            defaults={"must_change_password": False, "agreed_to_terms": True},
        )
        other_u = User.objects.create_user("other_stu@test.local", "other_stu@test.local", "StrongPass123!")
        other_p = StudentProfile.objects.create(user=other_u, full_name="Other Student", email="other_stu@test.local", phone="+919000000088")
        StudentAccountSecurity.objects.create(student=other_p, must_change_password=False, agreed_to_terms=True)

        # Create 1 public course and 1 internal learning course via Admin API
        self.client.force_login(self.admin_user)
        pub_res = self.client.post(
            reverse("api_admin_courses"),
            data={"name": "Spoken English & Fluency", "description": "Official public course", "duration": "8 weeks", "fee": "4500.00", "category": "spoken", "is_active": True, "is_public": True},
            content_type="application/json",
        )
        self.assertEqual(pub_res.status_code, 201)
        pub_id = pub_res.json()["id"]

        int_res = self.client.post(
            reverse("api_admin_courses"),
            data={"name": "English Internal Batch", "description": "Internal batch", "duration": "6 weeks", "fee": "3500.00", "category": "spoken", "is_active": True},
            content_type="application/json",
        )
        self.assertEqual(int_res.status_code, 201)
        self.assertFalse(int_res.json()["is_public"])  # Defaults to False
        int_id = int_res.json()["id"]

        # Public list & detail expose ONLY is_public=True, is_active=True and NEVER expose fee
        self.client.logout()
        pub_list = self.client.get(reverse("api_courses"))
        self.assertEqual(pub_list.status_code, 200)
        pub_names = [c["name"] for c in pub_list.json()]
        self.assertIn("Spoken English & Fluency", pub_names)
        self.assertNotIn("English Internal Batch", pub_names)
        for c in pub_list.json():
            self.assertNotIn("fee", c)

        self.assertEqual(self.client.get(reverse("api_course_detail", kwargs={"pk": pub_id})).status_code, 200)
        self.assertEqual(self.client.get(reverse("api_course_detail", kwargs={"pk": int_id})).status_code, 404)

        # Admin attaches lesson, material & quiz to internal active course and assigns to student_profile
        self.client.force_login(self.admin_user)
        g_res = self.client.post(
            reverse("api_admin_learning_grammar"),
            data={"course": int_id, "title": "Internal Grammar 1", "topic": "Tenses", "difficulty": "beginner", "explanation": "Rule", "is_published": True},
            content_type="application/json",
        )
        self.assertEqual(g_res.status_code, 201)
        q_res = self.client.post(
            reverse("api_admin_learning_quizzes"),
            data={"course": int_id, "title": "Internal Quiz 1", "difficulty": "beginner", "questions": [], "is_published": True},
            content_type="application/json",
        )
        self.assertEqual(q_res.status_code, 201)
        CourseMaterial.objects.create(course_id=int_id, title="Internal YT", material_type="youtube", youtube_url="https://youtu.be/dQw4w9WgXcQ")

        enr_res = self.client.post(
            reverse("api_admin_enrollments"),
            data={"student": self.student_profile.id, "course": int_id},
            content_type="application/json",
        )
        self.assertEqual(enr_res.status_code, 201)
        enr_id = enr_res.json()["id"]
        approve_res = self.client.patch(
            reverse("api_admin_enrollment_detail", kwargs={"pk": enr_id}),
            data={"status": "approved"},
            content_type="application/json",
        )
        self.assertEqual(approve_res.status_code, 200)

        # Assigned student can access internal course lessons, materials, and quizzes
        self.client.force_login(self.student_user)
        self.assertEqual(len(self.client.get(reverse("api_learning_grammar_list")).json()), 1)
        self.assertEqual(len(self.client.get(reverse("api_learning_quiz_list")).json()), 1)
        self.assertEqual(self.client.get(reverse("api_student_course_materials", kwargs={"course_id": int_id})).status_code, 200)

        # Another student cannot access internal course
        self.client.force_login(other_u)
        self.assertEqual(len(self.client.get(reverse("api_learning_grammar_list")).json()), 0)
        self.assertEqual(self.client.get(reverse("api_student_course_materials", kwargs={"course_id": int_id})).status_code, 403)

        # Inactive course revokes learning access
        self.client.force_login(self.admin_user)
        self.client.patch(reverse("api_admin_course_detail", kwargs={"pk": int_id}), data={"is_active": False}, content_type="application/json")
        self.client.force_login(self.student_user)
        self.assertEqual(len(self.client.get(reverse("api_learning_grammar_list")).json()), 0)

    # 11. Inactive public course is hidden from the public API
    def test_11_inactive_public_course_hidden_from_public_api(self):
        active_public = Course.objects.create(
            name="Active Public Course",
            description="Currently enrollable public course.",
            duration="8 Weeks",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
            is_public=True,
        )
        inactive_public = Course.objects.create(
            name="Inactive Public Course",
            description="Deactivated public course.",
            duration="8 Weeks",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=False,
            is_public=True,
        )

        res_list = self.client.get(reverse("api_courses"))
        self.assertEqual(res_list.status_code, 200)
        public_names = [c["name"] for c in res_list.json()]
        self.assertIn("Active Public Course", public_names)
        self.assertNotIn("Inactive Public Course", public_names)

        self.assertEqual(
            self.client.get(reverse("api_course_detail", kwargs={"pk": active_public.id})).status_code, 200
        )
        self.assertEqual(
            self.client.get(reverse("api_course_detail", kwargs={"pk": inactive_public.id})).status_code, 404
        )
