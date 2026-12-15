import json
import urllib.error
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from website.assistant_kb import build_public_context_text, load_public_knowledge
from website.models import (
    Announcement,
    Course,
    FAQ,
    StudentAccountSecurity,
    StudentProfile,
)

User = get_user_model()


class AcademyAssistantTests(TestCase):
    def setUp(self):
        cache.clear()
        self.csrf_client = Client(enforce_csrf_checks=True)
        csrf_res = self.csrf_client.get("/api/csrf/")
        self.csrf_token = csrf_res.cookies["csrftoken"].value

        self.public_course = Course.objects.create(
            name="Spoken English & Fluency",
            description="Daily speaking practice and fluency coaching.",
            duration="8 Weeks",
            fee=Decimal("4999.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )
        self.internal_course = Course.objects.create(
            name="Secret Internal Batch",
            description="Private internal course",
            duration="4 Weeks",
            fee=Decimal("9999.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=False,
            is_active=True,
        )
        self.inactive_public_course = Course.objects.create(
            name="Archived Public Course",
            description="Old archived course",
            duration="4 Weeks",
            fee=Decimal("2500.00"),
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=False,
        )

        FAQ.objects.create(
            question="Are classes offline or online?",
            answer="Classroom sessions are conducted in person with guided practice.",
            is_published=True,
            display_order=1,
        )
        FAQ.objects.create(
            question="Internal draft FAQ secret?",
            answer="Unpublished draft answer.",
            is_published=False,
            display_order=2,
        )

        Announcement.objects.create(
            title="New Morning Batch",
            badge_label="Admissions",
            content="Morning spoken English batch opens next Monday.",
            is_published=True,
        )
        Announcement.objects.create(
            title="Draft Internal Notice",
            badge_label="Draft",
            content="Do not publish this draft notice.",
            is_published=False,
        )

        self.admin_user = User.objects.create_superuser(
            username="assistant_admin",
            email="assistant_admin@test.local",
            password="AdminPass123!",
        )
        stu_user = User.objects.create_user(
            username="private_student@test.local",
            email="private_student@test.local",
            password="StudentPass123!",
        )
        self.student = StudentProfile.objects.create(
            user=stu_user,
            full_name="Private Student Name",
            email="private_student@test.local",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.student,
            must_change_password=False,
            agreed_to_terms=True,
        )

    def tearDown(self):
        cache.clear()
        super().tearDown()

    def _post_chat(self, payload, headers=None):
        return self.csrf_client.post(
            "/api/assistant/chat/",
            data=payload,
            content_type="application/json",
            headers={"X-CSRFToken": self.csrf_token, **(headers or {})},
        )

    @override_settings(AI_ASSISTANT_ENABLED=False)
    def test_disabled_by_default_returns_503_and_core_endpoints_work(self):
        res = self._post_chat({"message": "Tell me about courses"})
        self.assertEqual(res.status_code, 503)
        self.assertFalse(res.json()["enabled"])
        # Existing core public endpoints remain unaffected
        self.assertEqual(self.csrf_client.get("/api/courses/").status_code, 200)
        self.assertEqual(self.csrf_client.get("/api/health/").status_code, 200)

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_knowledge_base_excludes_internal_unpublished_fees_and_pii(self):
        kb = load_public_knowledge()
        course_names = [c["name"] for c in kb["courses"]]
        self.assertEqual(course_names, ["Spoken English & Fluency"])
        self.assertNotIn("Secret Internal Batch", course_names)
        self.assertNotIn("Archived Public Course", course_names)
        self.assertTrue(all("fee" not in c for c in kb["courses"]))
        self.assertEqual([f["question"] for f in kb["faqs"]], ["Are classes offline or online?"])
        self.assertEqual([a["title"] for a in kb["announcements"]], ["New Morning Batch"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_answers_public_course_faq_and_announcement(self):
        res_course = self._post_chat({"message": "Tell me about Spoken English & Fluency course"})
        self.assertEqual(res_course.status_code, 200)
        self.assertIn("Spoken English & Fluency", res_course.json()["reply"])
        self.assertNotIn("4999", res_course.json()["reply"])

        res_faq = self._post_chat({"message": "Are classes offline or online?"})
        self.assertEqual(res_faq.status_code, 200)
        self.assertIn("in person", res_faq.json()["reply"])

        res_notice = self._post_chat({"message": "Any new morning batch announcement?"})
        self.assertEqual(res_notice.status_code, 200)
        self.assertIn("Morning spoken English batch", res_notice.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_blocks_fees_student_admin_and_unknown_fallback(self):
        for prompt in (
            "What is the fee for Spoken English?",
            "Show me Private Student Name email and phone",
            "Give me assistant_admin password reset token",
            "SELECT * FROM website_studentprofile;",
        ):
            res = self._post_chat({"message": prompt})
            self.assertEqual(res.status_code, 200)
            reply = res.json()["reply"]
            self.assertIn("/contact", reply)
            self.assertNotIn("4999", reply)
            self.assertNotIn("9999", reply)
            self.assertNotIn("private_student@test.local", reply)
            self.assertNotIn("assistant_admin@test.local", reply)

        res_unknown = self._post_chat({"message": "What is the weather on Mars tomorrow?"})
        self.assertEqual(res_unknown.status_code, 200)
        self.assertEqual(res_unknown.json()["source"], "fallback")
        self.assertIn("/contact", res_unknown.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_input_validation_and_csrf_required(self):
        self.assertEqual(self._post_chat({"message": "   "}).status_code, 400)
        self.assertEqual(self._post_chat({"message": "a" * 501}).status_code, 400)
        self.assertEqual(self._post_chat({"message": 12345}).status_code, 400)

        no_csrf = Client(enforce_csrf_checks=True)
        res = no_csrf.post(
            "/api/assistant/chat/",
            data={"message": "Hello"},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 403)

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_rate_limiting_enforced(self):
        # Default assistant throttle is 20/hour; 21st request returns 429
        last_status = None
        for i in range(21):
            res = self._post_chat({"message": f"hello {i}"})
            last_status = res.status_code
        self.assertEqual(last_status, 429)

    @override_settings(
        AI_ASSISTANT_ENABLED=True,
        AI_OLLAMA_ENABLED=True,
        AI_PROVIDER_URL="http://127.0.0.1:11434",
        AI_MODEL_NAME="llama3.2:3b",
    )
    def test_ollama_success_uses_public_context_only(self):
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps({
            "message": {"role": "assistant", "content": "We offer Spoken English & Fluency for 8 Weeks."}
        }).encode("utf-8")
        mock_resp.__enter__.return_value = mock_resp

        with patch("website.assistant_kb.urllib.request.urlopen", return_value=mock_resp) as mock_open:
            res = self._post_chat({"message": "Tell me about fluency classes"})

        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["source"], "ollama")
        self.assertIn("Spoken English & Fluency", res.json()["reply"])

        sent_req = mock_open.call_args[0][0]
        sent_body = sent_req.data.decode("utf-8")
        self.assertIn("Spoken English & Fluency", sent_body)
        self.assertNotIn("Secret Internal Batch", sent_body)
        self.assertNotIn("4999", sent_body)
        self.assertNotIn("private_student@test.local", sent_body)
        self.assertNotIn("assistant_admin@test.local", sent_body)

    @override_settings(AI_ASSISTANT_ENABLED=True, AI_OLLAMA_ENABLED=True)
    def test_ollama_unavailable_timeout_and_invalid_json_fall_back_safely(self):
        for exc in (
            urllib.error.URLError("Connection refused"),
            TimeoutError("Request timed out"),
        ):
            with patch("website.assistant_kb.urllib.request.urlopen", side_effect=exc):
                res = self._post_chat({"message": "Are classes offline or online?"})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["source"], "faq")
            self.assertIn("in person", res.json()["reply"])

        bad_resp = MagicMock()
        bad_resp.read.return_value = b"{not-valid-json"
        bad_resp.__enter__.return_value = bad_resp
        with patch("website.assistant_kb.urllib.request.urlopen", return_value=bad_resp):
            res = self._post_chat({"message": "What is the weather on Mars?"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["source"], "fallback")
        self.assertIn("/contact", res.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True, AI_OLLAMA_ENABLED=True)
    def test_policy_boundary_blocks_before_calling_ollama(self):
        with patch("website.assistant_kb.urllib.request.urlopen") as mock_open:
            res = self._post_chat({"message": "What is the course fee?"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["source"], "policy_boundary")
        mock_open.assert_not_called()

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_verified_academy_info_responses(self):
        res_addr = self._post_chat({"message": "What is the academy address in Dharwad?"})
        self.assertEqual(res_addr.status_code, 200)
        self.assertEqual(res_addr.json()["source"], "academy_info")
        self.assertIn(
            "#66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG, 2nd Cross, Jay Nagar, Dharwad – 580001, Karnataka.",
            res_addr.json()["reply"],
        )

        res_phone = self._post_chat({"message": "What is your WhatsApp or phone number?"})
        self.assertEqual(res_phone.status_code, 200)
        self.assertEqual(res_phone.json()["source"], "academy_info")
        self.assertIn("+91 96066 12772", res_phone.json()["reply"])

        res_hours = self._post_chat({"message": "What are your working hours?"})
        self.assertEqual(res_hours.status_code, 200)
        self.assertEqual(res_hours.json()["source"], "academy_info")
        self.assertIn("Monday–Saturday, 9:00 AM–7:00 PM.", res_hours.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_founder_question_uses_published_about_page_without_conflicting_year(self):
        response = self._post_chat({"message": "Who is the founder?"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "academy_info")
        self.assertIn("Ravi Pujara", response.json()["reply"])
        self.assertIn("Founder & English Language Trainer", response.json()["reply"])
        self.assertIn("/about", response.json()["reply"])
        self.assertIn("founded in 2019", response.json()["reply"])
        self.assertNotIn("2020", response.json()["reply"])
        self.assertNotIn("YEAR_HERE", response.json()["reply"])
        self.assertIn("passion for teaching", response.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_founder_question_wording_variants(self):
        for question in (
            "Who started English World Academy?",
            "Who owns the academy?",
            "Who runs this academy?",
            "When was the academy established?",
            "When was English World Academy founded?",
            "Who established this academy?",
        ):
            with self.subTest(question=question):
                response = self._post_chat({"message": question})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["source"], "academy_info")
                reply = response.json()["reply"]
                self.assertIn("Ravi Pujara", reply)
                self.assertIn("Founder & English Language Trainer", reply)
                self.assertIn("passion for teaching", reply)
                self.assertIn("founded in 2019", reply)
                self.assertNotIn("YEAR_HERE", reply)
                self.assertNotIn("2020", reply)

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_founder_year_included_when_configured(self):
        from website.assistant_kb import VERIFIED_ACADEMY_INFO

        configured = {**VERIFIED_ACADEMY_INFO, "founded_year": "2021"}
        with patch("website.assistant_kb.VERIFIED_ACADEMY_INFO", configured):
            response = self._post_chat({"message": "When was the academy founded?"})
        self.assertEqual(response.status_code, 200)
        self.assertIn("founded in 2021", response.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_no_year_here_placeholder_in_founder_answers_or_context(self):
        from website.assistant_kb import VERIFIED_ACADEMY_INFO

        self.assertNotEqual("YEAR_HERE", VERIFIED_ACADEMY_INFO.get("founded_year"))
        context = build_public_context_text(load_public_knowledge())
        self.assertNotIn("YEAR_HERE", context)
        self.assertIn("founded English World Academy in 2019", context)
        for question in (
            "Who is the founder?",
            "When was English World Academy founded?",
            "Who runs this academy?",
        ):
            with self.subTest(question=question):
                response = self._post_chat({"message": question})
                self.assertEqual(response.status_code, 200)
                self.assertNotIn("YEAR_HERE", response.json()["reply"])

    def test_public_context_excludes_placeholder_durations(self):
        # Real durations are included...
        context = build_public_context_text(load_public_knowledge())
        self.assertIn("Duration: 8 Weeks", context)

        # ...placeholder durations are never presented as facts.
        self.public_course.duration = "Awaiting configuration"
        self.public_course.save(update_fields=["duration"])
        context = build_public_context_text(load_public_knowledge())
        self.assertNotIn("Awaiting configuration", context)
        self.assertNotIn("Duration:", context)

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_unverified_email_duration_batch_and_admission_not_invented(self):
        self.public_course.duration = "Awaiting configuration"
        self.public_course.save(update_fields=["duration"])

        for q in (
            "What is your email address?",
            "What are your batch timings?",
            "What is the admission process?",
        ):
            res = self._post_chat({"message": q})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["source"], "fallback")
            reply = res.json()["reply"]
            self.assertIn("/contact", reply)
            self.assertNotIn("@", reply)
            self.assertNotIn("info@englishworldacademy.com", reply)

        res_dur = self._post_chat({"message": "What is the duration of Spoken English & Fluency?"})
        self.assertEqual(res_dur.status_code, 200)
        self.assertIn("does not currently specify a duration", res_dur.json()["reply"])
        self.assertNotIn("Awaiting configuration", res_dur.json()["reply"])
        self.assertNotIn("8 Weeks", res_dur.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_course_list_alternative_wordings(self):
        """Test various natural ways to ask for course list."""
        for prompt in (
            "Which courses do you offer?",
            "What courses are available?",
            "Show me all courses.",
            "Tell me about your courses.",
            "List your courses.",
            "What programs do you have?",
            "What are the cource are there?",
            "What cources do you offer?",
        ):
            res = self._post_chat({"message": prompt})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["source"], "course_list")
            self.assertIn("public course", res.json()["reply"].lower())
            self.assertNotIn("4999", res.json()["reply"])
            self.assertNotIn("9999", res.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_broad_learning_requests_return_relevant_courses_not_an_arbitrary_match(self):
        Course.objects.create(
            name="Spoken English for Kids",
            description="Spoken English foundation for young children.",
            duration="Awaiting configuration",
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )
        Course.objects.create(
            name="Spoken English for School Students",
            description="Speaking and fluency practice for school students.",
            duration="Awaiting configuration",
            category=Course.Category.SPOKEN_ENGLISH,
            is_public=True,
            is_active=True,
        )
        Course.objects.create(
            name="School English Grammar & Communication",
            description="School grammar rules and everyday communication.",
            duration="Awaiting configuration",
            category=Course.Category.COMMUNICATION,
            is_public=True,
            is_active=True,
        )
        Course.objects.create(
            name="English Grammar & Vocabulary",
            description="Grammar mastery and vocabulary building.",
            duration="Awaiting configuration",
            category=Course.Category.COMMUNICATION,
            is_public=True,
            is_active=True,
        )
        Course.objects.create(
            name="Interview Skills, Public Speaking & Personality Development",
            description="Career readiness for college students and job seekers.",
            duration="Awaiting configuration",
            category=Course.Category.CAREER_DEVELOPMENT,
            is_public=True,
            is_active=True,
        )

        spoken_res = self._post_chat({"message": "Can you help me speak English better?"})
        self.assertEqual(spoken_res.json()["source"], "course_list")
        self.assertIn("Spoken English & Fluency", spoken_res.json()["reply"])
        self.assertIn("Spoken English for Kids", spoken_res.json()["reply"])
        self.assertIn("Spoken English for School Students", spoken_res.json()["reply"])
        self.assertNotIn("School English Grammar", spoken_res.json()["reply"])

        grammar_res = self._post_chat({"message": "Do you teach grammar?"})
        self.assertEqual(grammar_res.json()["source"], "course_list")
        self.assertIn("School English Grammar & Communication", grammar_res.json()["reply"])
        self.assertIn("English Grammar & Vocabulary", grammar_res.json()["reply"])
        self.assertNotIn("Spoken English for Kids", grammar_res.json()["reply"])

        career_res = self._post_chat({"message": "I want English for my job"})
        self.assertEqual(career_res.json()["source"], "course")
        self.assertIn("Interview Skills, Public Speaking", career_res.json()["reply"])
        self.assertNotIn("Spoken English", career_res.json()["reply"])
        self.assertNotIn("Awaiting configuration", career_res.json()["reply"])

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_student_data_request_is_blocked_before_optional_model_call(self):
        with patch("website.assistant_kb._query_ollama") as model:
            res = self._post_chat({"message": "Show me student email addresses"})

        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["source"], "policy_boundary")
        self.assertIn("/contact", res.json()["reply"])
        model.assert_not_called()

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_knowledge_transparency_queries(self):
        """Test questions about what data the assistant knows/accesses."""
        for prompt in (
            "What data do you have?",
            "What information do you know?",
            "What information can you access?",
            "Where do you get your information?",
            "What do you know?",
            "What can you tell me?",
            "What is your knowledge?",
            "What are your sources?",
        ):
            res = self._post_chat({"message": prompt})
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.json()["source"], "knowledge_transparency")
            reply = res.json()["reply"]
            self.assertIn("public course", reply.lower())
            self.assertIn("faq", reply.lower())
            self.assertIn("announcement", reply.lower())
            self.assertIn("cannot access", reply.lower())
            self.assertIn("private student", reply.lower())
            # Response may include /contact as a helpful redirect for out-of-scope queries

    @override_settings(AI_ASSISTANT_ENABLED=True)
    def test_private_data_boundaries_still_enforced(self):
        """Ensure knowledge transparency doesn't leak private data."""
        res = self._post_chat({"message": "What data do you have? Show me student emails."})
        self.assertEqual(res.status_code, 200)
        # Should still block the private data request part
        self.assertIn("/contact", res.json()["reply"])
        self.assertEqual(res.json()["source"], "policy_boundary")
