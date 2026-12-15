import io
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from website.models import Gallery, Review, StudentProfile

User = get_user_model()


class Module6ModerationAndGalleryTests(TestCase):
    def setUp(self):
        self.client = Client()

        # 1. Staff Admin User
        self.admin_user = User.objects.create_user(
            username="moderator_admin",
            email="moderator@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=False,
            first_name="Moderator",
            last_name="Admin",
        )

        # 2. Student User (unauthorized for admin APIs)
        self.student_user = User.objects.create_user(
            username="student_mod@example.com",
            email="student_mod@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
            first_name="Student",
            last_name="Mod",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Student Mod",
            email="student_mod@example.com",
            phone="+919876543200",
        )

        # URLs
        self.admin_login_url = reverse("api_admin_login")
        self.public_reviews_url = reverse("api_reviews")
        self.admin_reviews_url = reverse("api_admin_reviews")
        self.admin_gallery_url = reverse("api_admin_gallery")

        from PIL import Image
        buf = io.BytesIO()
        img = Image.new("RGB", (20, 20), color="blue")
        img.save(buf, format="PNG")
        self.small_png_bytes = buf.getvalue()

    def _login_admin(self):
        self.client.login(username="moderator_admin", password="AdminPassword123!")

    def _login_student(self):
        self.client.login(username="student_mod@example.com", password="StudentPass123!")

    # =========================================================================
    # Review Moderation Tests
    # =========================================================================

    def test_01_unauthenticated_cannot_access_admin_reviews(self):
        """Unauthenticated requests must be rejected."""
        res = self.client.get(self.admin_reviews_url)
        self.assertIn(res.status_code, [401, 403])

    def test_02_student_cannot_access_admin_reviews(self):
        """Authenticated student users cannot access review moderation endpoints."""
        self._login_student()
        res = self.client.get(self.admin_reviews_url)
        self.assertEqual(res.status_code, 403)

    def test_03_admin_can_list_and_filter_reviews(self):
        """Admin can list all reviews, filter by approval status, and search."""
        Review.objects.create(name="Alice Pending", rating=5, message="Great academy!", approved=False)
        Review.objects.create(name="Bob Approved", rating=4, message="Good teachers.", approved=True)

        self._login_admin()

        # All reviews
        res_all = self.client.get(self.admin_reviews_url)
        self.assertEqual(res_all.status_code, 200)
        self.assertGreaterEqual(len(res_all.json()), 2)

        # Pending filter
        res_pending = self.client.get(f"{self.admin_reviews_url}?approved=false")
        self.assertEqual(res_pending.status_code, 200)
        pending_names = [r["name"] for r in res_pending.json()]
        self.assertIn("Alice Pending", pending_names)
        self.assertNotIn("Bob Approved", pending_names)

        # Approved filter
        res_approved = self.client.get(f"{self.admin_reviews_url}?approved=true")
        self.assertEqual(res_approved.status_code, 200)
        approved_names = [r["name"] for r in res_approved.json()]
        self.assertIn("Bob Approved", approved_names)
        self.assertNotIn("Alice Pending", approved_names)

        # Search filter
        res_search = self.client.get(f"{self.admin_reviews_url}?search=Alice")
        self.assertEqual(res_search.status_code, 200)
        self.assertEqual(len(res_search.json()), 1)
        self.assertEqual(res_search.json()[0]["name"], "Alice Pending")

    def test_04_admin_can_approve_and_unapprove_review(self):
        """Approving a review makes it appear on the public site; unapproving hides it."""
        review = Review.objects.create(
            name="Charlie Reviewer", rating=5, message="Outstanding coaching!", approved=False
        )
        detail_url = reverse("api_admin_review_detail", kwargs={"pk": review.id})

        # 1. Initially unapproved -> public review list does not contain it
        pub_res1 = self.client.get(self.public_reviews_url)
        self.assertNotIn("Outstanding coaching!", [r["message"] for r in pub_res1.json()])

        # 2. Admin approves review
        self._login_admin()
        approve_res = self.client.patch(
            detail_url,
            {"approved": True},
            content_type="application/json",
        )
        self.assertEqual(approve_res.status_code, 200)
        self.assertTrue(approve_res.json()["approved"])

        # 3. Public review list now displays it
        pub_res2 = self.client.get(self.public_reviews_url)
        self.assertIn("Outstanding coaching!", [r["message"] for r in pub_res2.json()])

        # 4. Admin unapproves review
        unapprove_res = self.client.patch(
            detail_url,
            {"approved": False},
            content_type="application/json",
        )
        self.assertEqual(unapprove_res.status_code, 200)
        self.assertFalse(unapprove_res.json()["approved"])

        # 5. Public review list hides it again
        pub_res3 = self.client.get(self.public_reviews_url)
        self.assertNotIn("Outstanding coaching!", [r["message"] for r in pub_res3.json()])

    def test_05_admin_can_edit_review_and_validates_rating(self):
        """Admin can edit reviewer name, rating, and message; invalid ratings are rejected."""
        review = Review.objects.create(name="David", rating=3, message="Decent course.", approved=True)
        detail_url = reverse("api_admin_review_detail", kwargs={"pk": review.id})
        self._login_admin()

        # Valid edit
        edit_res = self.client.patch(
            detail_url,
            {"name": "David Updated", "rating": 5, "message": "Actually, excellent course!"},
            content_type="application/json",
        )
        self.assertEqual(edit_res.status_code, 200)
        review.refresh_from_db()
        self.assertEqual(review.name, "David Updated")
        self.assertEqual(review.rating, 5)
        self.assertEqual(review.message, "Actually, excellent course!")

        # Invalid rating: 6
        bad_rating_res = self.client.patch(
            detail_url,
            {"rating": 6},
            content_type="application/json",
        )
        self.assertEqual(bad_rating_res.status_code, 400)

        # Invalid rating: 0
        bad_rating_zero = self.client.patch(
            detail_url,
            {"rating": 0},
            content_type="application/json",
        )
        self.assertEqual(bad_rating_zero.status_code, 400)

    def test_06_admin_can_delete_review(self):
        """Admin can permanently delete a review."""
        review = Review.objects.create(name="To Delete", rating=1, message="Spam message", approved=False)
        detail_url = reverse("api_admin_review_detail", kwargs={"pk": review.id})
        self._login_admin()

        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(Review.objects.filter(id=review.id).exists())

    # =========================================================================
    # Public Review Submission Tests
    # =========================================================================

    def test_public_review_submission_saves_review_pending_approval(self):
        """Unauthenticated POST to the public submit endpoint saves the review unapproved."""
        res = self.client.post(
            reverse("api_review_create"),
            data={
                "name": "Asha Student",
                "rating": 5,
                "message": "The speaking practice helped me gain confidence.",
            },
        )
        self.assertEqual(res.status_code, 201)

        review = Review.objects.get()
        self.assertEqual(review.name, "Asha Student")
        self.assertEqual(review.rating, 5)
        self.assertEqual(review.message, "The speaking practice helped me gain confidence.")
        self.assertFalse(review.approved)
        self.assertFalse(res.json()["approved"])

    def test_public_review_submission_invalid_data_rejected_and_saves_nothing(self):
        """Out-of-range rating and missing required fields return 400 and save nothing."""
        res_bad_rating = self.client.post(
            reverse("api_review_create"),
            data={
                "name": "Asha Student",
                "rating": 9,
                "message": "The speaking practice helped me gain confidence.",
            },
        )
        self.assertEqual(res_bad_rating.status_code, 400)

        res_missing_name = self.client.post(
            reverse("api_review_create"),
            data={
                "rating": 5,
                "message": "The speaking practice helped me gain confidence.",
            },
        )
        self.assertEqual(res_missing_name.status_code, 400)

        self.assertEqual(Review.objects.count(), 0)

    # =========================================================================
    # Gallery Management Tests
    # =========================================================================

    def test_07_unauthenticated_and_student_cannot_access_admin_gallery(self):
        """Non-admin users cannot access admin gallery APIs."""
        # Unauthenticated
        res_unauth = self.client.get(self.admin_gallery_url)
        self.assertIn(res_unauth.status_code, [401, 403])

        # Student user
        self._login_student()
        res_student = self.client.get(self.admin_gallery_url)
        self.assertEqual(res_student.status_code, 403)

    def test_08_admin_can_list_gallery_images(self):
        """Admin can list all gallery images with URLs."""
        test_file = SimpleUploadedFile("classroom.png", self.small_png_bytes, content_type="image/png")
        Gallery.objects.create(title="Classroom Interaction", image=test_file)

        self._login_admin()
        res = self.client.get(self.admin_gallery_url)
        self.assertEqual(res.status_code, 200)
        titles = [item["title"] for item in res.json()]
        self.assertIn("Classroom Interaction", titles)
        # Check image_url is provided
        item = next(i for i in res.json() if i["title"] == "Classroom Interaction")
        self.assertIsNotNone(item["image_url"])

    def test_09_admin_can_upload_valid_gallery_image(self):
        """Admin can upload an image up to 5 MB in valid formats."""
        self._login_admin()
        upload_file = SimpleUploadedFile("presentation.png", self.small_png_bytes, content_type="image/png")

        res = self.client.post(
            self.admin_gallery_url,
            {"title": "Student Presentation 2026", "image": upload_file},
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["title"], "Student Presentation 2026")
        self.assertIsNotNone(data["image_url"])
        self.assertTrue(Gallery.objects.filter(id=data["id"]).exists())

    def test_10_admin_upload_rejects_oversized_image(self):
        """Images strictly exceeding 5 MB (5,242,880 bytes) must be rejected with HTTP 400."""
        self._login_admin()
        oversized_bytes = b"0" * (5 * 1024 * 1024 + 1024)
        big_file = SimpleUploadedFile("too_large.png", oversized_bytes, content_type="image/png")

        res = self.client.post(
            self.admin_gallery_url,
            {"title": "Too Large Photo", "image": big_file},
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("exceed 5 MB", str(res.json()))

    def test_11_admin_upload_rejects_invalid_file_types(self):
        """Non-image files must be rejected with HTTP 400."""
        self._login_admin()
        script_file = SimpleUploadedFile("malicious.py", b"import os\nprint('bad')", content_type="text/plain")

        res = self.client.post(
            self.admin_gallery_url,
            {"title": "Script Attempt", "image": script_file},
        )
        self.assertEqual(res.status_code, 400)
        json_str = str(res.json())
        self.assertTrue("Invalid file extension" in json_str or "Invalid image type" in json_str)

    def test_12_admin_can_edit_gallery_title_and_delete(self):
        """Admin can edit an image's title and delete it."""
        test_file = SimpleUploadedFile("event.png", self.small_png_bytes, content_type="image/png")
        gallery_item = Gallery.objects.create(title="Original Title", image=test_file)
        detail_url = reverse("api_admin_gallery_detail", kwargs={"pk": gallery_item.id})

        self._login_admin()

        # Edit title
        patch_res = self.client.patch(
            detail_url,
            {"title": "Updated Event Title"},
            content_type="application/json",
        )
        self.assertEqual(patch_res.status_code, 200)
        gallery_item.refresh_from_db()
        self.assertEqual(gallery_item.title, "Updated Event Title")

        # Delete image
        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(Gallery.objects.filter(id=gallery_item.id).exists())
