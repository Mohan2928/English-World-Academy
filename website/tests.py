from django.test import TestCase, override_settings
from django.urls import reverse

from django.contrib.auth import get_user_model

from .models import Course, CourseEnrollment, StudentProfile


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class CourseManagementTests(TestCase):
    def create_student(self, email="asha@example.com"):
        user_model = get_user_model()
        user = user_model.objects.create_user(
            username=email,
            email=email,
            password="LearnEnglish!824",
        )
        return StudentProfile.objects.create(
            user=user,
            full_name="Asha Student",
            email=email,
            phone="9606612772",
        )

    def create_course(self, name="Spoken English", is_active=True, is_public=True):
        return Course.objects.create(
            name=name,
            description="Practice English in interactive sessions.",
            duration="90 days",
            fee="2500.00",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=is_active,
            is_public=is_public,
        )

    def test_enrollment_admin_can_approve_and_reject(self):
        student = self.create_student()
        course = self.create_course()
        enrollment = CourseEnrollment.objects.create(student=student, course=course)
        admin_user = get_user_model().objects.create_superuser(
            username="academy-admin",
            email="admin@example.com",
            password="AdminPassword!824",
        )
        self.client.force_login(admin_user)
        change_url = reverse(
            "admin:website_courseenrollment_change",
            args=[enrollment.pk],
        )

        for status in (
            CourseEnrollment.Status.APPROVED,
            CourseEnrollment.Status.REJECTED,
        ):
            with self.subTest(status=status):
                response = self.client.post(
                    change_url,
                    {
                        "student": student.pk,
                        "course": course.pk,
                        "status": status,
                        "admin_remarks": f"Enrollment {status}.",
                        "_save": "Save",
                    },
                )
                self.assertEqual(response.status_code, 302)
                enrollment.refresh_from_db()
                self.assertEqual(enrollment.status, status)
                self.assertEqual(enrollment.admin_remarks, f"Enrollment {status}.")

    def test_admin_can_create_edit_and_delete_course_without_enrollments(self):
        admin_user = get_user_model().objects.create_superuser(
            username="academy-admin",
            email="admin@example.com",
            password="AdminPassword!824",
        )
        self.client.force_login(admin_user)

        add_response = self.client.post(
            reverse("admin:website_course_add"),
            {
                "name": "Admin Created Course",
                "description": "A course created from Django Admin.",
                "duration": "12 weeks",
                "fee": "1800.00",
                "category": Course.Category.COMMUNICATION,
                "is_active": "on",
                "_save": "Save",
            },
        )
        self.assertEqual(add_response.status_code, 302)
        course = Course.objects.get(name="Admin Created Course")

        edit_response = self.client.post(
            reverse("admin:website_course_change", args=[course.pk]),
            {
                "name": "Edited Course",
                "description": "Updated course description.",
                "duration": "16 weeks",
                "fee": "2200.00",
                "category": Course.Category.COMMUNICATION,
                "is_active": "on",
                "_save": "Save",
            },
        )
        self.assertEqual(edit_response.status_code, 302)
        course.refresh_from_db()
        self.assertEqual(course.name, "Edited Course")
        self.assertEqual(str(course.fee), "2200.00")

        delete_response = self.client.post(
            reverse("admin:website_course_delete", args=[course.pk]),
            {"post": "yes"},
        )
        self.assertEqual(delete_response.status_code, 302)
        self.assertFalse(Course.objects.filter(pk=course.pk).exists())
