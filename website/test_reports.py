from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from website.models import (
    AssessmentQuiz,
    Contact,
    Course,
    CourseEnrollment,
    Review,
    StudentAccountSecurity,
    StudentProfile,
    StudentQuizAttempt,
)

User = get_user_model()


class AdminReportsExportTests(TestCase):
    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            username="rep_admin",
            email="rep_admin@test.local",
            password="AdminPass123!",
        )
        self.student_user = User.objects.create_user(
            username="rep_stu@test.local",
            email="rep_stu@test.local",
            password="StudentPass123!",
        )
        self.student = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Report Test Student",
            email="rep_stu@test.local",
            phone="+919999999999",
        )
        StudentAccountSecurity.objects.create(
            student=self.student,
            must_change_password=False,
            agreed_to_terms=True,
        )

        self.pub_course = Course.objects.create(
            name="Public Report Course",
            description="Public",
            duration="6 weeks",
            fee=3000,
            category="spoken",
            is_public=True,
            is_active=True,
        )
        self.int_course = Course.objects.create(
            name="Internal Report Course",
            description="Internal",
            duration="8 weeks",
            fee=4500,
            category="exam",
            is_public=False,
            is_active=True,
        )
        CourseEnrollment.objects.create(
            student=self.student,
            course=self.int_course,
            status=CourseEnrollment.Status.APPROVED,
        )
        CourseEnrollment.objects.create(
            student=self.student,
            course=self.pub_course,
            status=CourseEnrollment.Status.PENDING,
        )
        Contact.objects.create(
            full_name="Enquiry Visitor",
            email="enq@test.local",
            phone="+919111111111",
            message="Interested in batch",
            status=Contact.Status.NEW,
        )
        Review.objects.create(
            name="Happy Reviewer",
            rating=5,
            message="Great classes!",
            approved=True,
        )
        self.quiz = AssessmentQuiz.objects.create(
            course=self.int_course,
            title="Report Quiz",
            difficulty="beginner",
            pass_percentage=50,
            time_limit_minutes=15,
            is_published=True,
            questions=[],
        )
        StudentQuizAttempt.objects.create(
            student=self.student,
            quiz=self.quiz,
            answers={},
            auto_graded_score=8,
            total_auto_marks=10,
            passed=True,
            is_fully_evaluated=True,
        )

        self.anon_client = APIClient()
        self.student_client = APIClient()
        self.student_client.force_authenticate(user=self.student_user)
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(user=self.admin_user)

    def test_permissions_block_anonymous_and_student(self):
        for rtype in ("students", "courses", "enrollments", "enquiries", "reviews", "learning"):
            res_anon = self.anon_client.get(f"/api/admin/reports/export/?type={rtype}&export_format=csv")
            self.assertIn(res_anon.status_code, (401, 403))
            res_stu = self.student_client.get(f"/api/admin/reports/export/?type={rtype}&export_format=pdf")
            self.assertEqual(res_stu.status_code, 403)

    def test_admin_can_export_csv_and_pdf_all_types(self):
        for rtype in ("students", "courses", "enrollments", "enquiries", "reviews", "learning"):
            csv_res = self.admin_client.get(f"/api/admin/reports/export/?type={rtype}&export_format=csv")
            self.assertEqual(csv_res.status_code, 200)
            self.assertIn("text/csv", csv_res["Content-Type"])
            body_text = csv_res.content.decode("utf-8")
            self.assertNotIn("pbkdf2_", body_text)
            self.assertNotIn("StudentPass123!", body_text)

            pdf_res = self.admin_client.get(f"/api/admin/reports/export/?type={rtype}&export_format=pdf")
            self.assertEqual(pdf_res.status_code, 200)
            self.assertEqual(pdf_res["Content-Type"], "application/pdf")
            self.assertTrue(pdf_res.content.startswith(b"%PDF-1.4"))
            self.assertTrue(pdf_res.content.rstrip().endswith(b"%%EOF"))

    def test_enrollment_and_enquiry_filters_and_invalid_params(self):
        res_app = self.admin_client.get("/api/admin/reports/courses/?enrollment_status=approved")
        self.assertEqual(res_app.status_code, 200)
        enrs = res_app.json()["enrollments"]
        self.assertEqual(len(enrs), 1)
        self.assertEqual(enrs[0]["status"], "approved")

        res_er = self.admin_client.get("/api/admin/reports/enquiries-reviews/?enquiry_status=new&review_status=approved")
        self.assertEqual(res_er.status_code, 200)
        self.assertEqual(len(res_er.json()["enquiries"]["records"]), 1)
        self.assertEqual(len(res_er.json()["reviews"]["records"]), 1)

        bad_type = self.admin_client.get("/api/admin/reports/export/?type=secrets&export_format=csv")
        self.assertEqual(bad_type.status_code, 400)
        bad_fmt = self.admin_client.get("/api/admin/reports/export/?type=students&export_format=xlsx")
        self.assertEqual(bad_fmt.status_code, 400)

        pub_courses = self.anon_client.get("/api/courses/").json()
        self.assertTrue(all("fee" not in c for c in pub_courses))
