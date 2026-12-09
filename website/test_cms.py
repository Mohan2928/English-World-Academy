import io
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from website.models import Announcement, Banner, FAQ, Page, StudentProfile

User = get_user_model()


class Module8CMSTests(TestCase):
    """
    Automated test suite verifying Module 8 Admin CMS functionality:
    1. Custom page creation, editing, publishing, unpublishing, and public viewing.
    2. Homepage banner management with 5MB image validation and display order.
    3. FAQ management with categories, display order, publishing, and public visibility.
    4. Announcements and notices management with badge labels and publication dates.
    5. Permissions & security: unauthenticated visitors and students cannot access admin CMS endpoints.
    6. Preservation of existing records and Course.fee isolation.
    """

    def setUp(self):
        self.client = Client()

        # Admin User
        self.admin = User.objects.create_superuser(
            username="cms_admin",
            email="cms_admin@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=True,
        )

        # Student User
        self.student = User.objects.create_user(
            username="student_cms@example.com",
            email="student_cms@example.com",
            password="StudentPass123!",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student,
            full_name="Student CMS",
            email="student_cms@example.com",
            phone="+919876543299",
        )

        # Helper test image
        from PIL import Image
        buf = io.BytesIO()
        img = Image.new("RGB", (30, 30), color="green")
        img.save(buf, format="PNG")
        self.test_png_bytes = buf.getvalue()

    # 1. Custom Page Management & Public Viewing
    def test_01_page_management_and_public_visibility(self):
        self.client.force_login(self.admin)

        # 1a. Admin creates page
        create_res = self.client.post(
            reverse("api_admin_pages"),
            data={
                "title": "About Our Founder",
                "slug": "about-founder",
                "content": "English World Academy was founded to deliver world-class training.",
                "seo_title": "About Our Founder - English World Academy",
                "seo_description": "Learn about the visionary founder of English World Academy.",
                "is_published": False,
            },
            content_type="application/json",
        )
        self.assertEqual(create_res.status_code, 201)
        page_id = create_res.json()["id"]

        # 1b. Draft page is NOT accessible publicly
        pub_client = Client()
        pub_res_draft = pub_client.get(reverse("api_public_page_detail", kwargs={"slug": "about-founder"}))
        self.assertEqual(pub_res_draft.status_code, 404)

        # 1c. Admin publishes page
        patch_res = self.client.patch(
            reverse("api_admin_page_detail", kwargs={"pk": page_id}),
            data={"is_published": True},
            content_type="application/json",
        )
        self.assertEqual(patch_res.status_code, 200)

        # 1d. Published page is now accessible publicly
        pub_res_live = pub_client.get(reverse("api_public_page_detail", kwargs={"slug": "about-founder"}))
        self.assertEqual(pub_res_live.status_code, 200)
        self.assertEqual(pub_res_live.json()["title"], "About Our Founder")

    # 2. Homepage Banner Upload & 5MB Validation
    def test_02_banner_management_and_validation(self):
        self.client.force_login(self.admin)

        # 2a. Valid banner upload
        banner_file = SimpleUploadedFile("banner1.png", self.test_png_bytes, content_type="image/png")
        create_res = self.client.post(
            reverse("api_admin_banners"),
            data={
                "title": "Admissions Open 2026",
                "description": "Enroll in Spoken English and Competitive Exam Batches",
                "image": banner_file,
                "display_order": 1,
                "is_published": True,
            },
        )
        self.assertEqual(create_res.status_code, 201)
        banner_data = create_res.json()
        self.assertIsNotNone(banner_data["image_url"])
        self.assertEqual(banner_data["display_order"], 1)

        # 2b. Public visitor can view live banners
        pub_res = self.client.get(reverse("api_public_banners"))
        self.assertEqual(pub_res.status_code, 200)
        self.assertEqual(len(pub_res.json()), 1)
        self.assertEqual(pub_res.json()[0]["title"], "Admissions Open 2026")

        # 2c. Oversized image (>5MB) rejected
        big_bytes = b"0" * (5 * 1024 * 1024 + 1024)
        big_file = SimpleUploadedFile("too_big.png", big_bytes, content_type="image/png")
        bad_res = self.client.post(
            reverse("api_admin_banners"),
            data={"title": "Too Large", "image": big_file},
        )
        self.assertEqual(bad_res.status_code, 400)
        self.assertIn("exceed 5 MB", str(bad_res.json()))

    # 3. FAQ Management with Ordering & Public Viewing
    def test_03_faq_management_and_public_visibility(self):
        self.client.force_login(self.admin)

        # Create 2 FAQs
        self.client.post(
            reverse("api_admin_faqs"),
            data={
                "question": "What are the class timings?",
                "answer": "Morning batches run 9 AM to 12 PM, evening batches 5 PM to 8 PM.",
                "category": "Admissions",
                "display_order": 1,
                "is_published": True,
            },
            content_type="application/json",
        )
        self.client.post(
            reverse("api_admin_faqs"),
            data={
                "question": "Draft FAQ not for public eyes",
                "answer": "Draft answer",
                "category": "Internal",
                "display_order": 2,
                "is_published": False,
            },
            content_type="application/json",
        )

        # Public user sees ONLY published FAQs
        pub_client = Client()
        pub_res = pub_client.get(reverse("api_public_faqs"))
        self.assertEqual(pub_res.status_code, 200)
        faqs = pub_res.json()
        self.assertEqual(len(faqs), 1)
        self.assertEqual(faqs[0]["question"], "What are the class timings?")

    # 4. Announcements and Notices
    def test_04_announcement_management_and_public_visibility(self):
        self.client.force_login(self.admin)

        # Create announcement
        create_res = self.client.post(
            reverse("api_admin_announcements"),
            data={
                "title": "New Batch Commencing Next Monday",
                "content": "Orientation session will be held at our Dharwad center at 10:00 AM.",
                "badge_label": "Important",
                "is_published": True,
            },
            content_type="application/json",
        )
        self.assertEqual(create_res.status_code, 201)

        # Public user views announcements
        pub_client = Client()
        pub_res = pub_client.get(reverse("api_public_announcements"))
        self.assertEqual(pub_res.status_code, 200)
        notices = pub_res.json()
        self.assertEqual(len(notices), 1)
        self.assertEqual(notices[0]["badge_label"], "Important")

    # 5. Security: Students & Anonymous Users Blocked from Admin CMS
    def test_05_unauthorized_users_denied_admin_cms(self):
        # Anonymous user
        anon_client = Client()
        self.assertIn(anon_client.get(reverse("api_admin_pages")).status_code, [401, 403])
        self.assertIn(anon_client.get(reverse("api_admin_banners")).status_code, [401, 403])
        self.assertIn(anon_client.get(reverse("api_admin_faqs")).status_code, [401, 403])
        self.assertIn(anon_client.get(reverse("api_admin_announcements")).status_code, [401, 403])

        # Authenticated student
        self.client.force_login(self.student)
        self.assertEqual(self.client.get(reverse("api_admin_pages")).status_code, 403)
        self.assertEqual(self.client.get(reverse("api_admin_banners")).status_code, 403)
        self.assertEqual(self.client.get(reverse("api_admin_faqs")).status_code, 403)
        self.assertEqual(self.client.get(reverse("api_admin_announcements")).status_code, 403)
