import json
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from website.models import AuditLog, Contact, StudentProfile

User = get_user_model()


class AdminEnquiriesAPITests(TestCase):
    def setUp(self):
        self.client = Client()

        # 1. Staff Admin User
        self.admin_user = User.objects.create_user(
            username="enquiry_admin",
            email="enquiry_admin@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=True,
        )

        # 2. Regular Non-Admin Student User
        self.student_user = User.objects.create_user(
            username="student_user@example.com",
            email="student_user@example.com",
            password="StudentPass123!",
            is_staff=False,
            is_superuser=False,
        )
        self.student_profile = StudentProfile.objects.create(
            user=self.student_user,
            full_name="Enrolled Student",
            email="student_user@example.com",
            phone="+919606612772",
        )

        # 3. Create sample contact enquiries
        self.demo_enquiry = Contact.objects.create(
            full_name="Rajesh Sharma",
            email="rajesh@example.com",
            phone="+919123456780",
            message="[FREE DEMO CLASS REQUEST]\n• Course: Spoken English Pro\n• Preferred Batch: Morning (9 AM - 12 PM)\n• Notes: Looking for fluency training",
            status=Contact.Status.NEW,
        )

        self.general_enquiry = Contact.objects.create(
            full_name="Pooja Patel",
            email="pooja@example.com",
            phone="+919123456781",
            message="Could you provide fee details and offline batch schedules for IELTS?",
            status=Contact.Status.IN_PROGRESS,
            admin_notes="Called once, prospect requested callback at 4 PM",
        )

        self.resolved_enquiry = Contact.objects.create(
            full_name="Amit Verma",
            email="amit@example.com",
            phone="+919123456782",
            message="[FREE DEMO CLASS REQUEST]\n• Course: Exam Preparation\n• Preferred Batch: Evening (5 PM - 8 PM)\n• Notes: None",
            status=Contact.Status.RESOLVED,
            resolved_at=timezone.now(),
            admin_notes="Demo conducted on Monday. Student enrolled.",
        )

    # 1. Admin listing access
    def test_01_admin_can_list_enquiries(self):
        self.client.force_login(self.admin_user)
        res = self.client.get(reverse("api_admin_enquiries"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("results", data)
        self.assertEqual(data["count"], 3)
        self.assertEqual(len(data["results"]), 3)

    # 2. Search filtering
    def test_02_search_filtering(self):
        self.client.force_login(self.admin_user)

        # Search by name
        res = self.client.get(reverse("api_admin_enquiries"), {"search": "Rajesh"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["full_name"], "Rajesh Sharma")

        # Search by phone
        res = self.client.get(reverse("api_admin_enquiries"), {"search": "9123456781"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["full_name"], "Pooja Patel")

        # Search by message text
        res = self.client.get(reverse("api_admin_enquiries"), {"search": "IELTS"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["full_name"], "Pooja Patel")

    # 3. Type filtering (demo vs general)
    def test_03_type_filtering(self):
        self.client.force_login(self.admin_user)

        # Filter demo only
        res = self.client.get(reverse("api_admin_enquiries"), {"type": "demo"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 2)
        for item in data["results"]:
            self.assertTrue(item["is_demo"])

        # Filter general only
        res = self.client.get(reverse("api_admin_enquiries"), {"type": "general"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertFalse(data["results"][0]["is_demo"])
        self.assertEqual(data["results"][0]["full_name"], "Pooja Patel")

    # 4. Status filtering
    def test_04_status_filtering(self):
        self.client.force_login(self.admin_user)

        # Status 'new'
        res = self.client.get(reverse("api_admin_enquiries"), {"status": "new"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["id"], self.demo_enquiry.id)

        # Status 'resolved'
        res = self.client.get(reverse("api_admin_enquiries"), {"status": "resolved"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["count"], 1)
        self.assertEqual(data["results"][0]["id"], self.resolved_enquiry.id)

    # 5. Detail view and demo parsing
    def test_05_admin_enquiry_detail_and_demo_parsing(self):
        self.client.force_login(self.admin_user)
        url = reverse("api_admin_enquiry_detail", kwargs={"pk": self.demo_enquiry.pk})
        res = self.client.get(url)
        self.assertEqual(res.status_code, 200)
        data = res.json()

        self.assertEqual(data["id"], self.demo_enquiry.id)
        self.assertEqual(data["full_name"], "Rajesh Sharma")
        self.assertTrue(data["is_demo"])
        self.assertEqual(data["demo_course"], "Spoken English Pro")
        self.assertEqual(data["demo_batch"], "Morning (9 AM - 12 PM)")
        self.assertEqual(data["demo_notes"], "Looking for fluency training")

    # 6. Status and notes update (PATCH)
    def test_06_admin_can_update_status_and_notes(self):
        self.client.force_login(self.admin_user)
        url = reverse("api_admin_enquiry_detail", kwargs={"pk": self.demo_enquiry.pk})

        payload = {
            "status": Contact.Status.IN_PROGRESS,
            "admin_notes": "Attempted phone call, left WhatsApp message",
        }
        res = self.client.patch(url, data=json.dumps(payload), content_type="application/json")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], Contact.Status.IN_PROGRESS)
        self.assertEqual(data["admin_notes"], "Attempted phone call, left WhatsApp message")

        # Verify DB update
        self.demo_enquiry.refresh_from_db()
        self.assertEqual(self.demo_enquiry.status, Contact.Status.IN_PROGRESS)
        self.assertEqual(self.demo_enquiry.admin_notes, "Attempted phone call, left WhatsApp message")

        # Verify Audit Log
        status_audit = AuditLog.objects.filter(
            action=AuditLog.Action.ENQUIRY_STATUS_UPDATED,
            target_id=str(self.demo_enquiry.id),
        ).first()
        self.assertIsNotNone(status_audit)

        notes_audit = AuditLog.objects.filter(
            action=AuditLog.Action.ENQUIRY_NOTES_UPDATED,
            target_id=str(self.demo_enquiry.id),
        ).first()
        self.assertIsNotNone(notes_audit)

    # 7. Resolved date setting and clearing behavior
    def test_07_resolved_at_lifecycle(self):
        self.client.force_login(self.admin_user)
        url = reverse("api_admin_enquiry_detail", kwargs={"pk": self.demo_enquiry.pk})

        self.assertIsNone(self.demo_enquiry.resolved_at)

        # Transition to resolved -> resolved_at set
        res = self.client.patch(
            url,
            data=json.dumps({"status": Contact.Status.RESOLVED}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIsNotNone(res.json()["resolved_at"])

        self.demo_enquiry.refresh_from_db()
        self.assertIsNotNone(self.demo_enquiry.resolved_at)

        # Transition back to in_progress -> resolved_at cleared
        res = self.client.patch(
            url,
            data=json.dumps({"status": Contact.Status.IN_PROGRESS}),
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.json()["resolved_at"])

        self.demo_enquiry.refresh_from_db()
        self.assertIsNone(self.demo_enquiry.resolved_at)

    # 8. Delete enquiry and audit logging
    def test_08_admin_can_delete_enquiry(self):
        self.client.force_login(self.admin_user)
        enquiry_id = self.resolved_enquiry.id
        url = reverse("api_admin_enquiry_detail", kwargs={"pk": enquiry_id})

        res = self.client.delete(url)
        self.assertEqual(res.status_code, 200)
        self.assertFalse(Contact.objects.filter(pk=enquiry_id).exists())

        # Verify Audit Log
        audit = AuditLog.objects.filter(
            action=AuditLog.Action.ENQUIRY_DELETED,
            target_id=str(enquiry_id),
        ).first()
        self.assertIsNotNone(audit)
        self.assertIn("Amit Verma", audit.summary)

        # Subsequent GET returns 404
        res2 = self.client.get(url)
        self.assertEqual(res2.status_code, 404)

    # 9. Unauthorized access rejection
    def test_09_unauthorized_users_rejected(self):
        url_list = reverse("api_admin_enquiries")
        url_detail = reverse("api_admin_enquiry_detail", kwargs={"pk": self.demo_enquiry.pk})

        # Anonymous user
        res = self.client.get(url_list)
        self.assertIn(res.status_code, (401, 403))

        res = self.client.patch(url_detail, data={"status": "resolved"}, content_type="application/json")
        self.assertIn(res.status_code, (401, 403))

        res = self.client.delete(url_detail)
        self.assertIn(res.status_code, (401, 403))

        # Authenticated regular student
        self.client.force_login(self.student_user)

        res = self.client.get(url_list)
        self.assertEqual(res.status_code, 403)

        res = self.client.get(url_detail)
        self.assertEqual(res.status_code, 403)

        res = self.client.patch(url_detail, data={"status": "resolved"}, content_type="application/json")
        self.assertEqual(res.status_code, 403)

        res = self.client.delete(url_detail)
        self.assertEqual(res.status_code, 403)

    # 10. Public contact submission still works with default status and security
    def test_10_public_contact_submission_preserves_security(self):
        url = reverse("api_contact")

        # Valid public submission
        payload = {
            "full_name": "Public Prospect",
            "email": "public@example.com",
            "phone": "+919876543219",
            "message": "Interested in Spoken English classes",
        }
        res = self.client.post(url, data=payload)
        self.assertEqual(res.status_code, 201)

        new_contact = Contact.objects.filter(email="public@example.com").first()
        self.assertIsNotNone(new_contact)
        self.assertEqual(new_contact.status, Contact.Status.NEW)
        self.assertEqual(new_contact.admin_notes, "")
        self.assertIsNone(new_contact.resolved_at)

        # Verify public response does NOT expose admin_notes or resolved_at
        data = res.json()
        self.assertNotIn("admin_notes", data)
        self.assertNotIn("resolved_at", data)
        self.assertNotIn("status", data)

        # Honeypot spam submission: filling the 'website' field silently succeeds without DB write
        spam_payload = {
            "full_name": "Spam Bot",
            "email": "bot@spam.com",
            "phone": "+919999999999",
            "message": "Visit our casino website",
            "website": "http://spamsite.com",
        }
        res_spam = self.client.post(url, data=spam_payload)
        self.assertEqual(res_spam.status_code, 201)
        self.assertFalse(Contact.objects.filter(email="bot@spam.com").exists())

    # 11. Public contact validation: required fields, invalid email and phone rejection
    def test_11_public_contact_validation_rejections(self):
        url = reverse("api_contact")

        # Invalid email
        res_bad_email = self.client.post(url, data={
            "full_name": "Test User",
            "email": "not-an-email",
            "phone": "+919876543210",
            "message": "Hello there",
        })
        self.assertEqual(res_bad_email.status_code, 400)
        self.assertIn("email", res_bad_email.json())

        # Invalid phone
        res_bad_phone = self.client.post(url, data={
            "full_name": "Test User",
            "email": "test@example.com",
            "phone": "invalid-phone",
            "message": "Hello there",
        })
        self.assertEqual(res_bad_phone.status_code, 400)
        self.assertIn("phone", res_bad_phone.json())

        # Blank full_name
        res_bad_name = self.client.post(url, data={
            "full_name": "   ",
            "email": "test@example.com",
            "phone": "+919876543210",
            "message": "Hello there",
        })
        self.assertEqual(res_bad_name.status_code, 400)
        self.assertIn("full_name", res_bad_name.json())

    # 12. Public contact submission without a CSRF token is rejected
    def test_12_public_contact_submission_without_csrf_token_rejected(self):
        csrf_client = Client(enforce_csrf_checks=True)
        res = csrf_client.post(reverse("api_contact"), data={
            "full_name": "No Token Visitor",
            "email": "csrf-no-token@example.com",
            "phone": "+919876543219",
            "message": "Interested in Spoken English classes",
        })
        self.assertEqual(res.status_code, 403)
        self.assertFalse(Contact.objects.filter(email="csrf-no-token@example.com").exists())

    # 13. Valid public contact submission saves every submitted field exactly
    def test_13_valid_contact_submission_saves_exact_fields(self):
        payload = {
            "full_name": "Exact Fields Visitor",
            "email": "exact-fields@example.com",
            "phone": "+919876543219",
            "message": "Please share details about the Spoken English course.",
        }
        res = self.client.post(reverse("api_contact"), data=payload)
        self.assertEqual(res.status_code, 201)

        contact = Contact.objects.get(email="exact-fields@example.com")
        self.assertEqual(contact.full_name, "Exact Fields Visitor")
        self.assertEqual(contact.email, "exact-fields@example.com")
        self.assertEqual(contact.phone, "+919876543219")
        self.assertEqual(contact.message, "Please share details about the Spoken English course.")

