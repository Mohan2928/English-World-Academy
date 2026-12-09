from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from website.models import Contact, Course, CourseEnrollment, Gallery, Review, StudentProfile

User = get_user_model()


class AdminDashboardStatsAuditTests(TestCase):
    def setUp(self):
        self.client = Client()

        # 1. Staff Admin User
        self.staff_user = User.objects.create_user(
            username="staff_stats_admin",
            email="staff_stats@englishworldacademy.com",
            password="StaffPassword123!",
            is_staff=True,
            is_superuser=False,
        )

        # 2. Regular Student User
        self.student_user = User.objects.create_user(
            username="student_user@example.com",
            email="student_user@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Enrolled Student One",
            email="student_user@example.com",
            phone="+919606612772",
        )

        # 3. Create Courses
        self.active_course = Course.objects.create(
            name="Spoken English Pro",
            description="Active course",
            duration="3 Months",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )
        self.inactive_course = Course.objects.create(
            name="Archived Seminar",
            description="Inactive course",
            duration="1 Week",
            category=Course.Category.COMMUNICATION,
            is_active=False,
        )

        # 4. Create Enrollments
        self.enrollment_pending = CourseEnrollment.objects.create(
            student=self.student_profile,
            course=self.active_course,
            status=CourseEnrollment.Status.PENDING,
        )

        # 5. Create Contact Enquiry
        self.enquiry = Contact.objects.create(
            full_name="Enquiry Prospect",
            email="prospect@example.com",
            phone="+919123456789",
            message="[FREE DEMO CLASS REQUEST] Please book morning demo",
        )

        # 6. Create Reviews (1 approved, 1 pending)
        self.review_approved = Review.objects.create(
            name="Praise Student",
            rating=5,
            message="Great classes!",
            approved=True,
        )
        self.review_pending = Review.objects.create(
            name="New Reviewer",
            rating=5,
            message="Awaiting approval",
            approved=False,
        )

    # 1. Verify statistics against actual database counts
    def test_01_stats_match_actual_database_counts(self):
        self.client.force_login(self.staff_user)

        res = self.client.get(reverse("api_admin_stats"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        stats = data["stats"]

        self.assertEqual(stats["total_students"], 1)
        self.assertEqual(stats["total_courses"], 2)
        self.assertEqual(stats["active_courses"], 1)
        self.assertEqual(stats["total_enrollments"], 1)
        self.assertEqual(stats["pending_enrollments"], 1)
        self.assertEqual(stats["approved_enrollments"], 0)
        self.assertEqual(stats["total_enquiries"], 1)
        self.assertEqual(stats["pending_reviews"], 1)
        self.assertEqual(stats["total_gallery_images"], 0)

        # Verify recent activities arrays
        self.assertEqual(len(data["recent_enrollments"]), 1)
        self.assertEqual(data["recent_enrollments"][0]["student__full_name"], "Enrolled Student One")
        self.assertEqual(len(data["recent_enquiries"]), 1)
        self.assertEqual(data["recent_enquiries"][0]["full_name"], "Enquiry Prospect")

    # 2. Verify student accounts cannot access statistics API
    def test_02_student_cannot_access_stats_api(self):
        self.client.force_login(self.student_user)

        res = self.client.get(reverse("api_admin_stats"))
        self.assertEqual(res.status_code, 403)
        self.assertIn("Administrator privileges required", res.json()["detail"])

    # 3. Verify unauthenticated guests cannot access statistics API
    def test_03_unauthenticated_cannot_access_stats_api(self):
        guest_client = Client()
        res = guest_client.get(reverse("api_admin_stats"))
        self.assertIn(res.status_code, [401, 403])

    # 4. Verify admin logout terminates access to statistics API
    def test_04_admin_logout_revokes_stats_access(self):
        self.client.force_login(self.staff_user)
        res_before = self.client.get(reverse("api_admin_stats"))
        self.assertEqual(res_before.status_code, 200)

        # Logout
        logout_res = self.client.post(reverse("api_admin_logout"))
        self.assertEqual(logout_res.status_code, 200)

        # After logout -> Forbidden
        res_after = self.client.get(reverse("api_admin_stats"))
        self.assertIn(res_after.status_code, [401, 403])
