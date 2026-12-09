import os
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from website.models import AuditLog, Course, CourseEnrollment, CourseMaterial, StudentAccountSecurity, StudentProfile

User = get_user_model()


class CourseMaterialsTests(TestCase):
    def setUp(self):
        self.client = Client()

        # Admin user
        self.admin = User.objects.create_superuser(
            username="material_admin",
            email="admin@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=True,
        )

        # Enrolled student
        self.student_user = User.objects.create_user(
            username="enrolled_student@example.com",
            email="enrolled_student@example.com",
            password="StudentPass123!",
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Enrolled Student",
            email="enrolled_student@example.com",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.student_profile,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Unenrolled student
        self.other_student_user = User.objects.create_user(
            username="other_student@example.com",
            email="other_student@example.com",
            password="OtherPass123!",
        )
        self.other_student_profile = StudentProfile.objects.create(
            user=self.other_student_user,
            full_name="Other Student",
            email="other_student@example.com",
            phone="+919123456780",
        )
        StudentAccountSecurity.objects.create(
            student=self.other_student_profile,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Test Course 1 (Spoken English)
        self.course = Course.objects.create(
            name="Spoken English Mastery",
            description="Full spoken course",
            duration="90 Days",
            fee=Decimal("4500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )

        # Test Course 2 (Exam Prep)
        self.other_course = Course.objects.create(
            name="Banking Exam English",
            description="Competitive exam prep",
            duration="60 Days",
            fee=Decimal("6000.00"),
            category=Course.Category.EXAM_PREPARATION,
            is_active=True,
        )

        # Approved enrollment in Course 1 for student_profile
        self.enrollment = CourseEnrollment.objects.create(
            student=self.student_profile,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )

        # Pending enrollment in Course 2 for student_profile
        self.pending_enrollment = CourseEnrollment.objects.create(
            student=self.student_profile,
            course=self.other_course,
            status=CourseEnrollment.Status.PENDING,
        )

    # 1. Admin can upload PDF material
    def test_01_admin_upload_pdf_material(self):
        self.client.force_login(self.admin)
        pdf_content = b"%PDF-1.4 Mock PDF syllabus content for testing course materials"
        file = SimpleUploadedFile("syllabus.pdf", pdf_content, content_type="application/pdf")

        res = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={
                "title": "Comprehensive Syllabus 2026",
                "description": "Full 90-day topic outline",
                "material_type": "document",
                "file": file,
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["title"], "Comprehensive Syllabus 2026")
        self.assertEqual(data["material_type"], "document")
        self.assertEqual(data["mime_type"], "application/pdf")
        self.assertIn("/api/materials/", data["download_url"])

        # Check AuditLog
        log = AuditLog.objects.filter(action=AuditLog.Action.MATERIAL_UPLOADED, target_id=str(data["id"])).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.actor, self.admin)

    # 2. Admin can upload ZIP material
    def test_02_admin_upload_zip_material(self):
        self.client.force_login(self.admin)
        zip_content = b"PK\x03\x04Mock zip content for assignments"
        file = SimpleUploadedFile("assignments.zip", zip_content, content_type="application/zip")

        res = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={
                "title": "Module 1 Practice Worksheets",
                "material_type": "archive",
                "file": file,
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["material_type"], "archive")
        self.assertEqual(data["mime_type"], "application/zip")

    # 3. Admin can upload MP4 video material
    def test_03_admin_upload_video_material(self):
        self.client.force_login(self.admin)
        video_content = b"Mock mp4 video bytes" * 100
        file = SimpleUploadedFile("lesson1.mp4", video_content, content_type="video/mp4")

        res = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={
                "title": "Lesson 1: Greetings & Introductions",
                "material_type": "video",
                "file": file,
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["material_type"], "video")
        self.assertEqual(data["mime_type"], "video/mp4")

    # 4. Admin can add YouTube video material
    def test_04_admin_add_youtube_material(self):
        self.client.force_login(self.admin)
        res = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={
                "title": "Pronunciation Masterclass",
                "description": "Live recorded session on vowel sounds",
                "material_type": "youtube",
                "youtube_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["material_type"], "youtube")
        self.assertEqual(data["youtube_id"], "dQw4w9WgXcQ")
        self.assertIsNone(data["file"])

    # 5. Invalid YouTube URL rejected
    def test_05_admin_youtube_validation(self):
        self.client.force_login(self.admin)
        res = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={
                "title": "Invalid Video Link",
                "material_type": "youtube",
                "youtube_url": "https://vimeo.com/123456",
            },
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("youtube_url", res.json())

    # 6. File extension and size validation
    def test_06_file_type_and_size_validation(self):
        self.client.force_login(self.admin)

        # Disallowed file extension (.exe)
        bad_file = SimpleUploadedFile("malicious.exe", b"binary content", content_type="application/octet-stream")
        res_bad_ext = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={"title": "Test", "material_type": "document", "file": bad_file},
        )
        self.assertEqual(res_bad_ext.status_code, 400)

        # Document with non-PDF extension
        txt_file = SimpleUploadedFile("notes.txt", b"plain text", content_type="text/plain")
        res_txt = self.client.post(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id}),
            data={"title": "Test", "material_type": "document", "file": txt_file},
        )
        self.assertEqual(res_txt.status_code, 400)

    # 7. Admin update and delete material
    def test_07_admin_update_and_delete_material(self):
        self.client.force_login(self.admin)
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Initial Title",
            description="Initial desc",
            material_type=CourseMaterial.MaterialType.YOUTUBE,
            youtube_url="https://youtu.be/dQw4w9WgXcQ",
        )

        # Update
        detail_url = reverse("api_admin_material_detail", kwargs={"pk": mat.id})
        update_res = self.client.patch(
            detail_url,
            data={"title": "Updated Title", "description": "Updated desc"},
            content_type="application/json",
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.json()["title"], "Updated Title")

        # Delete
        del_res = self.client.delete(detail_url)
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(CourseMaterial.objects.filter(id=mat.id).exists())

        # Check AuditLog
        del_log = AuditLog.objects.filter(action=AuditLog.Action.MATERIAL_DELETED, target_id=str(mat.id)).first()
        self.assertIsNotNone(del_log)

    # 8. Student access with approved enrollment
    def test_08_student_access_with_approved_enrollment(self):
        # Create materials for Course 1
        CourseMaterial.objects.create(
            course=self.course,
            title="Course 1 Handout",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
        )

        self.client.force_login(self.student_user)
        res = self.client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.course.id})
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["title"], "Course 1 Handout")

    # 9. Student access rejected when pending or not enrolled
    def test_09_student_access_rejected_when_pending_or_not_enrolled(self):
        # Student user has pending enrollment in other_course
        self.client.force_login(self.student_user)
        res_pending = self.client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.other_course.id})
        )
        self.assertEqual(res_pending.status_code, 403)
        self.assertIn("approved", res_pending.json()["detail"].lower())

        # Other student is not enrolled in course 1
        self.client.force_login(self.other_student_user)
        res_not_enrolled = self.client.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.course.id})
        )
        self.assertEqual(res_not_enrolled.status_code, 403)

        # Unauthenticated visitor
        unauthed = Client()
        res_unauthed = unauthed.get(
            reverse("api_student_course_materials", kwargs={"course_id": self.course.id})
        )
        self.assertIn(res_unauthed.status_code, [401, 403])

    # 10. File download access control
    def test_10_material_download_access_control(self):
        pdf_file = SimpleUploadedFile("sample.pdf", b"%PDF-1.4 Test file bytes for access check", content_type="application/pdf")
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Downloadable Notes",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
            file=pdf_file,
            file_size=len(b"%PDF-1.4 Test file bytes for access check"),
            mime_type="application/pdf",
        )
        dl_url = reverse("api_material_download", kwargs={"pk": mat.id})

        # 1. Enrolled student with approved enrollment can download
        self.client.force_login(self.student_user)
        res_student = self.client.get(dl_url)
        self.assertEqual(res_student.status_code, 200)
        self.assertEqual(res_student["Content-Type"], "application/pdf")

        # 2. Admin can download
        self.client.force_login(self.admin)
        res_admin = self.client.get(dl_url)
        self.assertEqual(res_admin.status_code, 200)

        # 3. Non-enrolled student is blocked
        self.client.force_login(self.other_student_user)
        res_blocked = self.client.get(dl_url)
        self.assertEqual(res_blocked.status_code, 403)

        # 4. Anonymous user is blocked
        unauthed = Client()
        res_anon = unauthed.get(dl_url)
        self.assertIn(res_anon.status_code, [401, 403])

    # 11. HTTP Range Request support for video seeking
    def test_11_http_range_request_video_streaming(self):
        video_bytes = b"0123456789abcdefghijklmnopqrstuvwxyz" * 10
        file = SimpleUploadedFile("stream.mp4", video_bytes, content_type="video/mp4")
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Streaming Lesson",
            material_type=CourseMaterial.MaterialType.VIDEO,
            file=file,
            file_size=len(video_bytes),
            mime_type="video/mp4",
        )
        dl_url = reverse("api_material_download", kwargs={"pk": mat.id})

        self.client.force_login(self.student_user)

        # Send Range request for bytes 0-9
        res = self.client.get(dl_url, HTTP_RANGE="bytes=0-9")
        self.assertEqual(res.status_code, 206)
        self.assertEqual(res["Content-Length"], "10")
        self.assertIn("bytes 0-9/", res["Content-Range"])
        self.assertEqual(res["Accept-Ranges"], "bytes")
        self.assertEqual(res.content, video_bytes[0:10])

    # 12. Non-admin users cannot access admin materials API
    def test_12_non_admin_cannot_access_admin_materials_api(self):
        self.client.force_login(self.student_user)
        res = self.client.get(
            reverse("api_admin_course_materials", kwargs={"course_id": self.course.id})
        )
        self.assertEqual(res.status_code, 403)

    # 13. Path traversal attack prevented on download
    def test_13_path_traversal_prevented(self):
        from unittest.mock import PropertyMock, patch
        self.client.force_login(self.admin)
        dummy_file = SimpleUploadedFile("traversal.pdf", b"%PDF-1.4 sample", content_type="application/pdf")
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Traversing Material",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
            file=dummy_file,
        )
        # Mock the FieldFile.path property to simulate an arbitrary file path outside PROTECTED_MEDIA_ROOT
        with patch("django.db.models.fields.files.FieldFile.path", new_callable=PropertyMock) as mock_path:
            mock_path.return_value = "C:\\Windows\\System32\\drivers\\etc\\hosts"
            res = self.client.get(reverse("api_material_download", kwargs={"pk": mat.id}))
            self.assertEqual(res.status_code, 404)

    # 14. Course.fee functionality preserved and concealed from students
    def test_14_course_fee_preserved_and_private(self):
        # 1. Admin can see fee
        self.client.force_login(self.admin)
        admin_res = self.client.get(reverse("api_admin_courses"))
        self.assertEqual(admin_res.status_code, 200)
        admin_course = next(c for c in admin_res.json() if c["id"] == self.course.id)
        self.assertIn("fee", admin_course)
        self.assertEqual(str(admin_course["fee"]), "4500.00")

        # 2. Public and student course endpoints omit fee
        self.client.force_login(self.student_user)
        student_res = self.client.get(reverse("api_courses"))
        self.assertEqual(student_res.status_code, 200)
        student_course = next(c for c in student_res.json() if c["id"] == self.course.id)
        self.assertNotIn("fee", student_course)

    # 15. Module 11 Step 1: Forced password change blocks material list & download
    def test_15_must_change_password_blocks_material_list_and_download(self):
        dummy_file = SimpleUploadedFile("protected_notes.txt", b"Secret study notes", content_type="text/plain")
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Protected Notes",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
            file=dummy_file,
        )

        # Admin resets student password -> must_change_password=True while agreed_to_terms remains True
        self.client.force_login(self.admin)
        reset_res = self.client.post(
            reverse("api_admin_student_reset_password", kwargs={"pk": self.student_profile.id})
        )
        self.assertEqual(reset_res.status_code, 200)

        self.student_user.refresh_from_db()
        self.client.force_login(self.student_user)
        list_res = self.client.get(reverse("api_student_course_materials", kwargs={"course_id": self.course.id}))
        self.assertEqual(list_res.status_code, 403)

        dl_res = self.client.get(reverse("api_material_download", kwargs={"pk": mat.id}))
        self.assertEqual(dl_res.status_code, 403)

        # Complete password change -> access restored for enrolled student, still denied for other student
        sec = self.student_profile.security
        sec.must_change_password = False
        sec.save(update_fields=["must_change_password"])

        self.assertEqual(
            self.client.get(reverse("api_student_course_materials", kwargs={"course_id": self.course.id})).status_code,
            200,
        )
        ok_dl = self.client.get(reverse("api_material_download", kwargs={"pk": mat.id}))
        self.assertEqual(ok_dl.status_code, 200)
        ok_dl.close()

        self.client.force_login(self.other_student_user)
        self.assertEqual(
            self.client.get(reverse("api_material_download", kwargs={"pk": mat.id})).status_code,
            403,
        )

    # 16. Module 11 Step 1: Inactive course blocks student material list & download
    def test_16_inactive_course_blocks_student_materials_and_download(self):
        dummy_file = SimpleUploadedFile("inactive_notes.txt", b"Archived course notes", content_type="text/plain")
        mat = CourseMaterial.objects.create(
            course=self.course,
            title="Inactive Course Notes",
            material_type=CourseMaterial.MaterialType.DOCUMENT,
            file=dummy_file,
        )

        self.course.is_active = False
        self.course.save(update_fields=["is_active"])

        self.student_user.refresh_from_db()
        self.client.force_login(self.student_user)
        list_res = self.client.get(reverse("api_student_course_materials", kwargs={"course_id": self.course.id}))
        self.assertEqual(list_res.status_code, 403)

        dl_res = self.client.get(reverse("api_material_download", kwargs={"pk": mat.id}))
        self.assertEqual(dl_res.status_code, 403)

        # Admin retains access to manage/download materials on inactive courses
        self.client.force_login(self.admin)
        admin_dl = self.client.get(reverse("api_material_download", kwargs={"pk": mat.id}))
        self.assertEqual(admin_dl.status_code, 200)
        admin_dl.close()

