import json
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from website.models import (
    AssessmentQuiz,
    Course,
    CourseEnrollment,
    GrammarLesson,
    ListeningComprehension,
    ReadingComprehension,
    StudentAccountSecurity,
    StudentLearningProgress,
    StudentProfile,
    StudentQuizAttempt,
    VocabularyWord,
)

User = get_user_model()


class LearningCourseAccessControlTests(TestCase):
    def setUp(self):
        self.admin_client = Client(enforce_csrf_checks=True)
        self.admin = User.objects.create_superuser(
            username="course_learn_admin",
            email="course_learn_admin@englishworldacademy.com",
            password="AdminStrongPass!123",
            is_staff=True,
            is_superuser=True,
        )

        self.course_a = Course.objects.create(
            name="Course A - Spoken English",
            description="Course A",
            duration="60 Days",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )
        self.course_b = Course.objects.create(
            name="Course B - Exam Prep",
            description="Course B",
            duration="90 Days",
            category=Course.Category.EXAM_PREPARATION,
            is_active=True,
        )
        self.inactive_course = Course.objects.create(
            name="Course C - Archived",
            description="Inactive course",
            duration="30 Days",
            category=Course.Category.COMMUNICATION,
            is_active=False,
        )

        self.stu_a = self._make_student("stu_a@example.com", "Student A", "+919800000001")
        self.stu_b = self._make_student("stu_b@example.com", "Student B", "+919800000002")
        self.stu_pending = self._make_student("stu_pending@example.com", "Student Pending", "+919800000003")
        self.stu_rejected = self._make_student("stu_rejected@example.com", "Student Rejected", "+919800000004")
        self.stu_unenrolled = self._make_student("stu_none@example.com", "Student None", "+919800000005")

        CourseEnrollment.objects.create(student=self.stu_a, course=self.course_a, status=CourseEnrollment.Status.APPROVED)
        CourseEnrollment.objects.create(student=self.stu_a, course=self.inactive_course, status=CourseEnrollment.Status.APPROVED)
        CourseEnrollment.objects.create(student=self.stu_b, course=self.course_b, status=CourseEnrollment.Status.APPROVED)
        CourseEnrollment.objects.create(student=self.stu_pending, course=self.course_a, status=CourseEnrollment.Status.PENDING)
        CourseEnrollment.objects.create(student=self.stu_rejected, course=self.course_a, status=CourseEnrollment.Status.REJECTED)

        # Course A content
        self.grammar_a = GrammarLesson.objects.create(
            course=self.course_a, topic="Tenses", title="Course A Grammar", difficulty="beginner", explanation="A", is_published=True
        )
        self.vocab_a = VocabularyWord.objects.create(
            course=self.course_a, word="Articulate", topic="Speaking", difficulty="beginner", definition="Clear", is_published=True
        )
        self.reading_a = ReadingComprehension.objects.create(
            course=self.course_a, title="Course A Reading", passage="Text A", questions=[], is_published=True
        )
        self.listening_a = ListeningComprehension.objects.create(
            course=self.course_a,
            title="Course A Audio",
            audio_file=SimpleUploadedFile("a.mp3", b"ID3\x03\x00\x00\x00DATA", content_type="audio/mpeg"),
            is_published=True,
        )
        self.quiz_a = AssessmentQuiz.objects.create(
            course=self.course_a,
            title="Course A Quiz",
            pass_percentage=50,
            questions=[{
                "id": "q1",
                "prompt": "2+2?",
                "question_type": "mcq",
                "options": ["4", "5"],
                "correct_answer": "4",
                "explanation": "Basic math",
                "marks": 1,
            }],
            is_published=True,
        )

        # Course B content
        self.grammar_b = GrammarLesson.objects.create(
            course=self.course_b, topic="Modals", title="Course B Grammar", difficulty="intermediate", explanation="B", is_published=True
        )
        self.quiz_b = AssessmentQuiz.objects.create(
            course=self.course_b,
            title="Course B Quiz",
            pass_percentage=50,
            questions=[{
                "id": "qb1",
                "prompt": "Pick B",
                "question_type": "mcq",
                "options": ["B", "C"],
                "correct_answer": "B",
                "explanation": "B is right",
                "marks": 1,
            }],
            is_published=True,
        )

        # Legacy content (course=None) and Inactive course content
        self.legacy_grammar = GrammarLesson.objects.create(
            course=None, topic="Legacy", title="Legacy Grammar", difficulty="beginner", explanation="Old", is_published=True
        )
        self.inactive_grammar = GrammarLesson.objects.create(
            course=self.inactive_course, topic="Archived", title="Inactive Course Grammar", difficulty="beginner", explanation="Old", is_published=True
        )

    def _make_student(self, email, name, phone):
        user = User.objects.create_user(username=email, email=email, password="StrongPass!123")
        prof = StudentProfile.objects.create(user=user, full_name=name, email=email, phone=phone)
        StudentAccountSecurity.objects.create(
            student=prof,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )
        return prof

    def _login(self, user):
        c = Client(enforce_csrf_checks=True)
        c.force_login(user)
        c.get(reverse("api_csrf"))
        return c, c.cookies["csrftoken"].value

    def test_01_admin_requires_active_course_and_can_edit_course(self):
        c, csrf = self._login(self.admin)

        # Missing course rejected
        res_missing = c.post(
            reverse("api_admin_learning_grammar"),
            data=json.dumps({"topic": "X", "title": "No Course", "difficulty": "beginner", "explanation": "x"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_missing.status_code, 400)

        # Inactive course rejected
        res_inactive = c.post(
            reverse("api_admin_learning_quizzes"),
            data=json.dumps({"course": self.inactive_course.id, "title": "Inactive Quiz", "difficulty": "beginner", "questions": []}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_inactive.status_code, 400)

        # Valid active course succeeds & edit course association succeeds
        res_ok = c.post(
            reverse("api_admin_learning_grammar"),
            data=json.dumps({"course": self.course_a.id, "topic": "X", "title": "Valid", "difficulty": "beginner", "explanation": "x"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_ok.status_code, 201)
        gid = res_ok.json()["id"]
        self.assertEqual(res_ok.json()["course_name"], self.course_a.name)

        res_patch = c.patch(
            reverse("api_admin_learning_grammar_detail", kwargs={"pk": gid}),
            data=json.dumps({"course": self.course_b.id}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )
        self.assertEqual(res_patch.status_code, 200)
        self.assertEqual(res_patch.json()["course"], self.course_b.id)
        self.assertEqual(res_patch.json()["course_name"], self.course_b.name)

    def test_02_approved_student_sees_only_own_active_course_and_legacy_hidden(self):
        c, _ = self._login(self.stu_a.user)

        g_list = c.get(reverse("api_learning_grammar_list")).json()
        self.assertEqual([g["id"] for g in g_list], [self.grammar_a.id])
        self.assertEqual(g_list[0]["course_name"], self.course_a.name)

        self.assertEqual([v["id"] for v in c.get(reverse("api_learning_vocabulary_list")).json()], [self.vocab_a.id])
        self.assertEqual([r["id"] for r in c.get(reverse("api_learning_reading_list")).json()], [self.reading_a.id])
        self.assertEqual([l["id"] for l in c.get(reverse("api_learning_listening_list")).json()], [self.listening_a.id])
        self.assertEqual([q["id"] for q in c.get(reverse("api_learning_quiz_list")).json()], [self.quiz_a.id])

        # Direct access to Course B, legacy, and inactive course content is denied (403)
        self.assertEqual(c.get(reverse("api_learning_grammar_detail", kwargs={"pk": self.grammar_b.id})).status_code, 403)
        self.assertEqual(c.get(reverse("api_learning_grammar_detail", kwargs={"pk": self.legacy_grammar.id})).status_code, 403)
        self.assertEqual(c.get(reverse("api_learning_grammar_detail", kwargs={"pk": self.inactive_grammar.id})).status_code, 403)
        self.assertEqual(c.get(reverse("api_learning_quiz_detail", kwargs={"pk": self.quiz_b.id})).status_code, 403)
        self.assertEqual(c.get(f"{reverse('api_learning_grammar_list')}?course={self.course_b.id}").status_code, 403)

    def test_03_unenrolled_pending_rejected_students_denied(self):
        for profile in (self.stu_unenrolled, self.stu_pending, self.stu_rejected):
            c, csrf = self._login(profile.user)
            self.assertEqual(c.get(reverse("api_learning_grammar_list")).json(), [])
            self.assertEqual(c.get(reverse("api_learning_quiz_list")).json(), [])
            self.assertEqual(c.get(reverse("api_learning_grammar_detail", kwargs={"pk": self.grammar_a.id})).status_code, 403)
            self.assertEqual(c.get(reverse("api_learning_reading_detail", kwargs={"pk": self.reading_a.id})).status_code, 403)
            self.assertEqual(c.get(reverse("api_learning_listening_audio", kwargs={"pk": self.listening_a.id})).status_code, 403)
            self.assertEqual(c.get(reverse("api_learning_quiz_detail", kwargs={"pk": self.quiz_a.id})).status_code, 403)
            self.assertEqual(
                c.post(
                    reverse("api_learning_quiz_submit", kwargs={"pk": self.quiz_a.id}),
                    data=json.dumps({"answers": {"q1": "4"}}),
                    content_type="application/json",
                    HTTP_X_CSRFTOKEN=csrf,
                ).status_code,
                403,
            )

    def test_04_quiz_sanitization_submit_and_progress_isolation(self):
        c_a, csrf_a = self._login(self.stu_a.user)

        # Pre-submit sanitization
        detail = c_a.get(reverse("api_learning_quiz_detail", kwargs={"pk": self.quiz_a.id}))
        self.assertEqual(detail.status_code, 200)
        q = detail.json()["questions"][0]
        self.assertNotIn("correct_answer", q)
        self.assertNotIn("explanation", q)

        # Student A cannot submit Course B quiz
        res_b = c_a.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.quiz_b.id}),
            data=json.dumps({"answers": {"qb1": "B"}}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_a,
        )
        self.assertEqual(res_b.status_code, 403)

        # Student A submits Course A quiz
        res_a = c_a.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.quiz_a.id}),
            data=json.dumps({"answers": {"q1": "4"}}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_a,
        )
        self.assertEqual(res_a.status_code, 200)
        self.assertEqual(res_a.json()["score"], 1.0)
        self.assertTrue(res_a.json()["passed"])

        # Student A cannot record progress for Course B activity
        res_prog_b = c_a.post(
            reverse("api_learning_progress"),
            data=json.dumps({"activity_type": "grammar", "activity_id": self.grammar_b.id}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_a,
        )
        self.assertEqual(res_prog_b.status_code, 403)

        # Student B progress does not include Student A's attempt
        c_b, _ = self._login(self.stu_b.user)
        prog_b = c_b.get(reverse("api_learning_progress")).json()
        self.assertEqual(prog_b["stats"]["total_quiz_attempts"], 0)
        self.assertEqual(prog_b["attempts"], [])
