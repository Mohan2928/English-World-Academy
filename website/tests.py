
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from django.contrib.auth import get_user_model

from .models import Contact, Course, CourseEnrollment, Review, StudentProfile


class WebsiteTests(TestCase):
    contact_data = {
        "full_name": "Asha Student",
        "email": "asha@example.com",
        "phone": "9876543210",
        "message": "I would like to know about spoken English classes.",
    }

    def test_homepage_loads(self):
        response = self.client.get(reverse("home"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'name="full_name"')
        self.assertContains(response, 'name="email"')
        self.assertContains(response, 'name="phone"')
        self.assertContains(response, 'name="message"')
        self.assertContains(response, 'name="csrfmiddlewaretoken"')

    def test_about_page_loads(self):
        response = self.client.get(reverse("about"))
        self.assertEqual(response.status_code, 200)

    def test_courses_page_loads(self):
        response = self.client.get(reverse("courses"))
        self.assertEqual(response.status_code, 200)

    def test_gallery_page_loads(self):
        response = self.client.get(reverse("gallery"))
        self.assertEqual(response.status_code, 200)

    def test_contact_page_loads(self):
        response = self.client.get(reverse("contact"))
        self.assertEqual(response.status_code, 200)

    def test_public_pages_have_page_specific_titles(self):
        page_titles = {
            "home": "English World Academy | Confident English Learning in Dharwad",
            "about": "About English World Academy | Our Story and Mission",
            "courses": "English Courses in Dharwad | English World Academy",
            "gallery": "Academy Gallery | English World Academy Dharwad",
            "contact": "Contact English World Academy | Course and Admission Enquiries",
        }

        for route_name, title in page_titles.items():
            with self.subTest(page=route_name):
                response = self.client.get(reverse(route_name))
                self.assertContains(response, f"<title>{title}</title>")
                self.assertContains(response, 'name="description"')

    def test_homepage_contact_submission_saves_enquiry(self):
        response = self.client.post(reverse("home"), self.contact_data)

        self.assertRedirects(response, f"{reverse('home')}#contact")
        self.assertEqual(Contact.objects.count(), 1)

    def test_homepage_contact_submission_stores_submitted_values(self):
        self.client.post(reverse("home"), self.contact_data)

        enquiry = Contact.objects.get()
        self.assertEqual(enquiry.full_name, self.contact_data["full_name"])
        self.assertEqual(enquiry.email, self.contact_data["email"])
        self.assertEqual(enquiry.phone, self.contact_data["phone"])
        self.assertEqual(enquiry.message, self.contact_data["message"])

    def test_homepage_contact_displays_success_message(self):
        response = self.client.post(
            reverse("home"),
            self.contact_data,
            follow=True,
        )

        self.assertContains(
            response,
            "Thank you! Your enquiry has been submitted successfully.",
        )

    def test_homepage_contact_requires_csrf_token(self):
        csrf_client = Client(enforce_csrf_checks=True)
        response = csrf_client.post(reverse("home"), self.contact_data)

        self.assertEqual(response.status_code, 403)
        self.assertEqual(Contact.objects.count(), 0)

    def test_invalid_homepage_contact_submission_shows_errors_and_preserves_values(self):
        invalid_data = {
            **self.contact_data,
            "email": "not-an-email",
            "phone": "",
        }
        response = self.client.post(reverse("home"), invalid_data)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Contact.objects.count(), 0)
        self.assertContains(response, "Enter a valid email address.")
        self.assertContains(response, "This field is required.")
        self.assertContains(response, 'value="Asha Student"')
        self.assertContains(response, 'value="not-an-email"')

    def test_review_submission_is_saved_pending_approval(self):
        response = self.client.post(
            reverse("home"),
            {
                "submit_review": "Submit Review",
                "name": "Asha Student",
                "rating": "5",
                "message": "The speaking practice helped me gain confidence.",
            },
        )

        self.assertRedirects(response, f"{reverse('home')}#testimonials")
        review = Review.objects.get()
        self.assertEqual(review.name, "Asha Student")
        self.assertEqual(review.rating, 5)
        self.assertFalse(review.approved)

    def test_invalid_contact_page_submission_shows_errors_and_preserves_values(self):
        invalid_data = {
            **self.contact_data,
            "email": "not-an-email",
        }
        response = self.client.post(reverse("contact"), invalid_data)

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Enter a valid email address.")
        self.assertContains(response, 'value="Asha Student"')
        self.assertContains(response, 'value="not-an-email"')

@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class StudentAccountTests(TestCase):
    registration_data = {
        "full_name": "Asha Student",
        "email": "asha@example.com",
        "phone": "+919606612772",
        "password": "LearnEnglish!824",
        "confirm_password": "LearnEnglish!824",
    }

    def create_student(self, email="asha@example.com", full_name="Asha Student"):
        user_model = get_user_model()
        user = user_model.objects.create_user(
            username=email.lower(),
            email=email.lower(),
            password="LearnEnglish!824",
        )
        return StudentProfile.objects.create(
            user=user,
            full_name=full_name,
            email=email.lower(),
            phone="+919606612772",
        )

    def create_course(self, name="Spoken English", is_active=True):
        return Course.objects.create(
            name=name,
            description="Practical speaking and communication lessons.",
            duration="90 days",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=is_active,
        )

    def test_public_student_registration_disabled_template(self):
        response = self.client.get(reverse("student_register"))
        self.assertRedirects(response, reverse("student_login"))
        post_response = self.client.post(reverse("student_register"), self.registration_data)
        self.assertRedirects(post_response, reverse("student_login"))
        self.assertEqual(get_user_model().objects.count(), 0)

    def test_login_page_renders(self):
        login_response = self.client.get(reverse("student_login"))
        self.assertEqual(login_response.status_code, 200)
        self.assertContains(login_response, 'name="email"')

    def test_student_can_login_and_logout(self):
        profile = self.create_student()
        login_response = self.client.post(
            reverse("student_login"),
            {
                "email": profile.email.upper(),
                "password": "LearnEnglish!824",
            },
        )

        self.assertRedirects(login_response, reverse("student_dashboard"))
        self.assertEqual(int(self.client.session["_auth_user_id"]), profile.user_id)

        logout_response = self.client.post(reverse("student_logout"))

        self.assertRedirects(logout_response, reverse("home"))
        self.assertNotIn("_auth_user_id", self.client.session)

    def test_dashboard_redirects_unauthenticated_visitors_to_login(self):
        response = self.client.get(reverse("student_dashboard"))

        self.assertRedirects(
            response,
            f"{reverse('student_login')}?next={reverse('student_dashboard')}",
        )

    def test_dashboard_and_enrollments_only_show_current_students_data(self):
        first_student = self.create_student()
        second_student = self.create_student(
            email="private@example.com",
            full_name="Private Student",
        )
        course = self.create_course()
        CourseEnrollment.objects.create(student=second_student, course=course)
        self.client.force_login(first_student.user)

        dashboard_response = self.client.get(reverse("student_dashboard"))
        enrollments_response = self.client.get(reverse("student_enrollments"))

        self.assertContains(dashboard_response, "Asha Student")
        self.assertNotContains(dashboard_response, "Private Student")
        self.assertNotContains(enrollments_response, "Spoken English")
        self.assertNotContains(enrollments_response, "Private Student")

    def test_student_profile_update_changes_only_current_students_profile(self):
        first_student = self.create_student()
        second_student = self.create_student(
            email="private@example.com",
            full_name="Private Student",
        )
        self.client.force_login(first_student.user)

        response = self.client.post(
            reverse("student_profile"),
            {"full_name": "Asha Updated", "phone": "9606612772"},
        )

        self.assertRedirects(response, reverse("student_profile"))
        first_student.refresh_from_db()
        second_student.refresh_from_db()
        self.assertEqual(first_student.full_name, "Asha Updated")
        self.assertEqual(first_student.user.first_name, "Asha Updated")
        self.assertEqual(second_student.full_name, "Private Student")

    def test_authenticated_student_portal_pages_render(self):
        student = self.create_student()
        course = self.create_course()
        self.client.force_login(student.user)

        page_urls = (
            reverse("student_dashboard"),
            reverse("student_profile"),
            reverse("student_enrollments"),
            reverse("course_detail", args=[course.pk]),
        )
        for url in page_urls:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_logout_requires_post(self):
        response = self.client.get(reverse("student_logout"))

        self.assertEqual(response.status_code, 405)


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

    def create_course(self, name="Spoken English", is_active=True):
        return Course.objects.create(
            name=name,
            description="Practice English in interactive sessions.",
            duration="90 days",
            fee="2500.00",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=is_active,
        )

    def test_course_listing_shows_active_courses_and_hides_inactive_courses(self):
        active_course = self.create_course()
        self.create_course(name="Hidden course", is_active=False)

        response = self.client.get(reverse("courses"))

        self.assertContains(response, active_course.name)
        self.assertNotContains(response, "Hidden course")

    def test_inactive_course_details_are_not_public(self):
        inactive_course = self.create_course(is_active=False)

        response = self.client.get(
            reverse("course_detail", args=[inactive_course.pk])
        )

        self.assertEqual(response.status_code, 404)

    def test_student_can_enroll_once_in_active_course(self):
        student = self.create_student()
        course = self.create_course()
        self.client.force_login(student.user)

        first_response = self.client.post(
            reverse("enroll_in_course", args=[course.pk])
        )
        second_response = self.client.post(
            reverse("enroll_in_course", args=[course.pk])
        )

        self.assertRedirects(
            first_response,
            reverse("course_detail", args=[course.pk]),
        )
        self.assertRedirects(
            second_response,
            reverse("course_detail", args=[course.pk]),
        )
        self.assertEqual(CourseEnrollment.objects.count(), 1)
        self.assertEqual(
            CourseEnrollment.objects.get().status,
            CourseEnrollment.Status.PENDING,
        )

    def test_student_cannot_enroll_in_inactive_course(self):
        student = self.create_student()
        inactive_course = self.create_course(is_active=False)
        self.client.force_login(student.user)

        response = self.client.post(
            reverse("enroll_in_course", args=[inactive_course.pk])
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(CourseEnrollment.objects.count(), 0)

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
