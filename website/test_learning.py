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


class Module9OnlineLearningTests(TestCase):
    """
    Automated test suite verifying Module 9 – Online English Learning:
    1. Admin Content Management (Grammar, Vocabulary, Reading, Listening, Quizzes).
    2. Role-based permissions & security (Admin vs Student vs Anonymous).
    3. Draft / Unpublished isolation (students cannot see unpublished content).
    4. Listening Comprehension audio validation & protected audio streaming.
    5. Quiz question sanitization (correct answers & explanations hidden from students).
    6. Server-side auto-scoring of MCQs and evaluation flags for written questions.
    7. Student learning progress tracking and student data isolation.
    """

    def setUp(self):
        self.client = Client()

        # Admin user
        self.admin = User.objects.create_superuser(
            username="admin_learning",
            email="admin_learning@englishworldacademy.com",
            password="AdminPassword123!",
            is_staff=True,
            is_superuser=True,
        )

        # Student A
        self.student_a_user = User.objects.create_user(
            username="student_a@example.com",
            email="student_a@example.com",
            password="StudentPass123!",
        )
        self.student_a_profile = StudentProfile.objects.create(
            user=self.student_a_user,
            full_name="Student Alpha",
            email="student_a@example.com",
            phone="+919876543210",
        )
        StudentAccountSecurity.objects.create(
            student=self.student_a_profile,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Student B (for isolation verification)
        self.student_b_user = User.objects.create_user(
            username="student_b@example.com",
            email="student_b@example.com",
            password="StudentPass123!",
        )
        self.student_b_profile = StudentProfile.objects.create(
            user=self.student_b_user,
            full_name="Student Beta",
            email="student_b@example.com",
            phone="+919876543211",
        )
        StudentAccountSecurity.objects.create(
            student=self.student_b_profile,
            must_change_password=False,
            agreed_to_terms=True,
            agreed_to_terms_at=timezone.now(),
        )

        # Active course and approved enrollments for both test students
        self.course = Course.objects.create(
            name="Spoken English Core",
            description="Core spoken English course.",
            duration="90 Days",
            category=Course.Category.SPOKEN_ENGLISH,
            is_active=True,
        )
        CourseEnrollment.objects.create(
            student=self.student_a_profile,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )
        CourseEnrollment.objects.create(
            student=self.student_b_profile,
            course=self.course,
            status=CourseEnrollment.Status.APPROVED,
        )

        # Create published and unpublished test content
        self.published_grammar = GrammarLesson.objects.create(
            course=self.course,
            topic="Tenses",
            title="Present Simple Tense",
            difficulty="beginner",
            explanation="Use present simple for routines and facts.",
            examples=["I drink coffee every morning.", "Water boils at 100 degrees."],
            exercises=[{"question": "She ___ (like) ice cream.", "answer": "likes"}],
            is_published=True,
        )
        self.draft_grammar = GrammarLesson.objects.create(
            course=self.course,
            topic="Conditionals",
            title="Third Conditional Draft",
            difficulty="advanced",
            explanation="Unpublished grammar content.",
            is_published=False,
        )

        self.published_vocab = VocabularyWord.objects.create(
            course=self.course,
            word="Persevere",
            pronunciation="ˌpɜː.sɪˈvɪər",
            part_of_speech="verb",
            definition="Continue in a course of action even in the face of difficulty.",
            difficulty="intermediate",
            topic="Character",
            example_sentences=["She persevered with her violin lessons."],
            practice_questions=[{"question": "Use persevere in a sentence."}],
            is_published=True,
        )
        self.draft_vocab = VocabularyWord.objects.create(
            course=self.course,
            word="Obfuscate",
            pronunciation="ˈɒb.fʌs.keɪt",
            part_of_speech="verb",
            definition="Make obscure or unclear.",
            difficulty="advanced",
            topic="Language",
            is_published=False,
        )

        self.published_reading = ReadingComprehension.objects.create(
            course=self.course,
            title="The History of Tea",
            difficulty="intermediate",
            passage="Tea has been consumed for thousands of years, originating in ancient China...",
            questions=[
                {
                    "type": "mcq",
                    "question": "Where did tea originate?",
                    "options": ["China", "India", "England"],
                    "correct_answer": "China",
                }
            ],
            is_published=True,
        )
        self.draft_reading = ReadingComprehension.objects.create(
            course=self.course,
            title="Space Exploration Draft",
            difficulty="advanced",
            passage="Secret draft passage...",
            is_published=False,
        )

        # Mock audio file for listening
        audio_content = b"ID3\x03\x00\x00\x00\x00\x00\x00FAKE_MP3_DATA_FOR_TESTING"
        self.test_audio_file = SimpleUploadedFile("sample.mp3", audio_content, content_type="audio/mpeg")
        self.published_listening = ListeningComprehension.objects.create(
            course=self.course,
            title="Ordering at a Restaurant",
            difficulty="beginner",
            audio_file=self.test_audio_file,
            description="Waiter: Good evening! Welcome to our restaurant...",
            questions=[
                {
                    "question": "What is the setting?",
                    "options": ["Restaurant", "Airport"],
                    "correct_answer": "Restaurant",
                }
            ],
            is_published=True,
        )
        self.draft_listening = ListeningComprehension.objects.create(
            course=self.course,
            title="Airport Announcement Draft",
            difficulty="intermediate",
            is_published=False,
        )

        # Assessment Quiz
        self.published_quiz = AssessmentQuiz.objects.create(
            course=self.course,
            title="General English Level Assessment",
            difficulty="beginner",
            pass_percentage=70,
            time_limit_minutes=10,
            questions=[
                {
                    "id": "q1",
                    "prompt": "Which sentence is grammatically correct?",
                    "question_type": "single_choice",
                    "options": ["She go to work.", "She goes to work.", "She going to work."],
                    "correct_answer": "She goes to work.",
                    "marks": 2,
                    "explanation": "Third person singular takes -s in present simple.",
                },
                {
                    "id": "q2",
                    "prompt": "Select the antonym of abundant.",
                    "question_type": "single_choice",
                    "options": ["Scarce", "Plentiful", "Excessive"],
                    "correct_answer": "Scarce",
                    "marks": 2,
                    "explanation": "Scarce means in short supply.",
                },
                {
                    "id": "q3",
                    "prompt": "Write a short summary (1-2 sentences) about your daily routine.",
                    "question_type": "written",
                    "marks": 3,
                    "explanation": "Evaluated on grammar, vocabulary, and punctuation.",
                },
            ],
            is_published=True,
        )
        self.draft_quiz = AssessmentQuiz.objects.create(
            course=self.course,
            title="Advanced TOEFL Practice Draft",
            difficulty="advanced",
            is_published=False,
        )

    # 1. Admin RBAC & Anonymous Protection
    def test_01_admin_permissions_and_rbac(self):
        # 1a. Anonymous cannot access admin learning endpoints
        res = self.client.get(reverse("api_admin_learning_grammar"))
        self.assertIn(res.status_code, [401, 403])

        # 1b. Student cannot access admin learning endpoints
        self.client.force_login(self.student_a_user)
        res = self.client.get(reverse("api_admin_learning_grammar"))
        self.assertEqual(res.status_code, 403)

        res = self.client.get(reverse("api_admin_learning_quiz_attempts"))
        self.assertEqual(res.status_code, 403)

        # 1c. Admin can list, create, edit, delete
        self.client.force_login(self.admin)
        res = self.client.get(reverse("api_admin_learning_grammar"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.json()), 2)  # both published and draft

        # Admin creates new grammar lesson
        create_res = self.client.post(
            reverse("api_admin_learning_grammar"),
            data=json.dumps({
                "course": self.course.id,
                "topic": "Prepositions",
                "title": "Prepositions of Place",
                "difficulty": "beginner",
                "explanation": "In, on, at usage.",
                "examples": ["The book is on the table."],
                "exercises": [],
                "is_published": True,
            }),
            content_type="application/json",
        )
        self.assertEqual(create_res.status_code, 201)
        created_id = create_res.json()["id"]

        # Admin edits it
        patch_res = self.client.patch(
            reverse("api_admin_learning_grammar_detail", kwargs={"pk": created_id}),
            data=json.dumps({"title": "Prepositions of Place (Updated)"}),
            content_type="application/json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["title"], "Prepositions of Place (Updated)")

        # Admin deletes it
        del_res = self.client.delete(reverse("api_admin_learning_grammar_detail", kwargs={"pk": created_id}))
        self.assertEqual(del_res.status_code, 204)

    # 2. Student Access & Draft Isolation
    def test_02_student_access_and_draft_isolation(self):
        # Anonymous cannot access student learning
        res = self.client.get(reverse("api_learning_grammar_list"))
        self.assertIn(res.status_code, [401, 403])

        # Logged in Student A
        self.client.force_login(self.student_a_user)

        # Grammar: only published returned
        res = self.client.get(reverse("api_learning_grammar_list"))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["id"], self.published_grammar.id)

        # Attempt to access draft grammar by ID -> 404
        draft_res = self.client.get(
            reverse("api_learning_grammar_detail", kwargs={"pk": self.draft_grammar.id})
        )
        self.assertEqual(draft_res.status_code, 404)

        # Vocabulary: only published returned
        vocab_res = self.client.get(reverse("api_learning_vocabulary_list"))
        self.assertEqual(vocab_res.status_code, 200)
        self.assertEqual(len(vocab_res.json()), 1)
        self.assertEqual(vocab_res.json()[0]["word"], "Persevere")

        # Reading: only published returned
        reading_res = self.client.get(reverse("api_learning_reading_list"))
        self.assertEqual(reading_res.status_code, 200)
        self.assertEqual(len(reading_res.json()), 1)
        self.assertEqual(reading_res.json()[0]["id"], self.published_reading.id)

        # Quizzes: only published returned, with metadata only and no questions/answers
        quiz_res = self.client.get(reverse("api_learning_quiz_list"))
        self.assertEqual(quiz_res.status_code, 200)
        quizzes = quiz_res.json()
        self.assertEqual(len(quizzes), 1)
        quiz_item = quizzes[0]
        self.assertEqual(quiz_item["id"], self.published_quiz.id)
        self.assertEqual(quiz_item["title"], self.published_quiz.title)
        self.assertEqual(quiz_item["question_count"], 3)
        self.assertNotIn("questions", quiz_item, "Quiz list response must NOT expose questions field!")
        self.assertNotIn("correct_answer", quiz_item, "Quiz list response must NOT leak correct_answer!")
        self.assertNotIn("explanation", quiz_item, "Quiz list response must NOT leak explanation!")

    # 3. Audio Validation & Protected Streaming
    def test_03_audio_validation_and_streaming(self):
        # 3a. Admin upload validation: reject invalid audio file format
        self.client.force_login(self.admin)
        bad_file = SimpleUploadedFile("danger.exe", b"BINARY_DATA", content_type="application/octet-stream")
        res = self.client.post(
            reverse("api_admin_learning_listening"),
            data={"course": self.course.id, "title": "Invalid File Test", "audio_file": bad_file},
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("audio_file", res.json())

        # 3b. Protected audio streaming: student can stream
        self.client.force_login(self.student_a_user)
        stream_res = self.client.get(
            reverse("api_learning_listening_audio", kwargs={"pk": self.published_listening.id})
        )
        self.assertIn(stream_res.status_code, [200, 206])
        self.assertEqual(stream_res.get("Content-Type"), "audio/mpeg")

        # 3c. Unauthenticated visitor cannot stream
        anon_client = Client()
        anon_res = anon_client.get(
            reverse("api_learning_listening_audio", kwargs={"pk": self.published_listening.id})
        )
        self.assertIn(anon_res.status_code, [401, 403])

    # 4. Quiz Sanitization and Server-Side Auto Scoring
    def test_04_quiz_sanitization_and_scoring(self):
        self.client.force_login(self.student_a_user)

        # 4a. Fetching quiz questions MUST NOT leak correct_answer or explanation
        detail_res = self.client.get(
            reverse("api_learning_quiz_detail", kwargs={"pk": self.published_quiz.id})
        )
        self.assertEqual(detail_res.status_code, 200)
        quiz_payload = detail_res.json()
        self.assertIn("questions", quiz_payload)
        for q in quiz_payload["questions"]:
            self.assertNotIn("correct_answer", q, "Student question must not leak correct_answer!")
            self.assertNotIn("explanation", q, "Student question must not leak explanation before submit!")

        # 4b. Student submits answers:
        # q1: correct ("She goes to work.") -> 2 marks
        # q2: incorrect ("Plentiful") -> 0 marks
        # q3: written answer ("I wake up at 7am every morning.") -> marked pending evaluation
        submit_res = self.client.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.published_quiz.id}),
            data=json.dumps({
                "answers": [
                    {"question_id": "q1", "student_answer": "She goes to work."},
                    {"question_id": "q2", "student_answer": "Plentiful"},
                    {"question_id": "q3", "student_answer": "I wake up at 7am every morning."},
                ]
            }),
            content_type="application/json",
        )
        self.assertEqual(submit_res.status_code, 200)
        result = submit_res.json()

        # Score checks
        self.assertEqual(result["score"], 2)  # only q1 awarded
        self.assertEqual(result["total_marks"], 7)  # 2 + 2 + 3 = 7
        self.assertFalse(result["is_fully_evaluated"])  # q3 is written, pending evaluation
        self.assertEqual(len(result["graded_answers"]), 3)

        # Verified attempt record in DB
        attempt = StudentQuizAttempt.objects.get(id=result["attempt_id"])
        self.assertEqual(attempt.student, self.student_a_profile)
        self.assertEqual(attempt.quiz, self.published_quiz)
        self.assertEqual(attempt.auto_graded_score, 2)
        self.assertFalse(attempt.is_fully_evaluated)

    # 5. Student Progress Tracking and Isolation
    def test_05_student_progress_tracking_and_isolation(self):
        self.client.force_login(self.student_a_user)

        # 5a. Record completion of activities
        p1 = self.client.post(
            reverse("api_learning_progress"),
            data=json.dumps({"activity_type": "grammar", "activity_id": self.published_grammar.id}),
            content_type="application/json",
        )
        self.assertEqual(p1.status_code, 201)

        p2 = self.client.post(
            reverse("api_learning_progress"),
            data=json.dumps({"activity_type": "vocabulary", "activity_id": self.published_vocab.id}),
            content_type="application/json",
        )
        self.assertEqual(p2.status_code, 201)

        # Student A submits a quiz attempt
        quiz_submit_res = self.client.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.published_quiz.id}),
            data=json.dumps({
                "answers": [
                    {"question_id": "q1", "student_answer": "She goes to work."},
                ]
            }),
            content_type="application/json",
        )
        self.assertEqual(quiz_submit_res.status_code, 200)

        # Check progress stats for Student A
        prog_res = self.client.get(reverse("api_learning_progress"))
        self.assertEqual(prog_res.status_code, 200)
        prog_data = prog_res.json()
        self.assertEqual(prog_data["stats"]["grammar_completed"], 1)
        self.assertEqual(prog_data["stats"]["vocabulary_completed"], 1)

        # 5b. Isolation: Log in as Student B
        self.client.force_login(self.student_b_user)
        b_prog_res = self.client.get(reverse("api_learning_progress"))
        self.assertEqual(b_prog_res.status_code, 200)
        b_data = b_prog_res.json()

        # Student B must see 0 completed activities and 0 quiz attempts
        self.assertEqual(b_data["stats"]["grammar_completed"], 0)
        self.assertEqual(b_data["stats"]["vocabulary_completed"], 0)
        self.assertEqual(len(b_data["attempts"]), 0)

        # 5c. Admin can view quiz attempts for all students
        self.client.force_login(self.admin)
        admin_attempts_res = self.client.get(reverse("api_admin_learning_quiz_attempts"))
        self.assertEqual(admin_attempts_res.status_code, 200)
        self.assertTrue(len(admin_attempts_res.json()) >= 1)
        self.assertEqual(admin_attempts_res.json()[0]["student_name"], "Student Alpha")

    # 6. Written Quiz Evaluation Workflow, Score Calculation & Permission Isolation
    def test_06_written_quiz_evaluation_workflow_and_permissions(self):
        # Student A submits mixed MCQ + written quiz (q1=2, q2=2, q3=3 marks)
        self.client.force_login(self.student_a_user)
        submit_res = self.client.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.published_quiz.id}),
            data=json.dumps({
                "answers": {
                    "q1": "She goes to work.",
                    "q2": "Scarce",
                    "q3": "I am learning spoken English and grammar every day.",
                }
            }),
            content_type="application/json",
        )
        self.assertEqual(submit_res.status_code, 200)
        attempt_id = submit_res.json()["attempt_id"]
        self.assertFalse(submit_res.json()["is_fully_evaluated"])
        self.assertFalse(submit_res.json()["passed"])

        eval_url = reverse("api_admin_learning_quiz_attempt_evaluate", kwargs={"pk": attempt_id})

        # Students cannot evaluate quiz attempts (403 Forbidden)
        for student_user in (self.student_a_user, self.student_b_user):
            self.client.force_login(student_user)
            forbidden_res = self.client.patch(
                eval_url,
                data=json.dumps({"evaluations": {"q3": {"marks_awarded": 3, "feedback": "Self grade"}}}),
                content_type="application/json",
            )
            self.assertEqual(forbidden_res.status_code, 403)

        # Admin views pending attempts
        self.client.force_login(self.admin)
        pending_res = self.client.get(reverse("api_admin_learning_quiz_attempts") + "?status=pending")
        self.assertEqual(pending_res.status_code, 200)
        self.assertEqual(len(pending_res.json()), 1)
        self.assertEqual(pending_res.json()[0]["evaluation_status"], "pending")

        # Admin evaluates written answer q3 (2 out of 3 marks) -> total 6 / 7 = 85.7%
        eval_res = self.client.patch(
            eval_url,
            data=json.dumps({
                "evaluations": {
                    "q3": {
                        "marks_awarded": 2,
                        "feedback": "Well structured sentence.",
                    }
                }
            }),
            content_type="application/json",
        )
        self.assertEqual(eval_res.status_code, 200)
        eval_data = eval_res.json()
        self.assertTrue(eval_data["is_fully_evaluated"])
        self.assertEqual(eval_data["evaluation_status"], "evaluated")
        self.assertEqual(eval_data["auto_graded_score"], 4.0)
        self.assertEqual(eval_data["written_score"], 2.0)
        self.assertEqual(eval_data["total_written_marks"], 3.0)
        self.assertEqual(eval_data["score"], 6.0)
        self.assertEqual(eval_data["total_marks"], 7.0)
        self.assertEqual(eval_data["percentage"], 85.7)
        self.assertTrue(eval_data["passed"])
        self.assertEqual(eval_data["written_answers"]["q3"]["feedback"], "Well structured sentence.")

        # Student A sees updated total score, pass status, and feedback in progress history
        self.client.force_login(self.student_a_user)
        prog_res = self.client.get(reverse("api_learning_progress"))
        self.assertEqual(prog_res.status_code, 200)
        prog_data = prog_res.json()
        self.assertEqual(prog_data["stats"]["quizzes_passed"], 1)
        att = prog_data["attempts"][0]
        self.assertTrue(att["is_fully_evaluated"])
        self.assertEqual(att["evaluation_status"], "evaluated")
        self.assertEqual(att["score"], 6.0)
        self.assertEqual(att["total_marks"], 7.0)
        self.assertEqual(att["percentage"], 85.7)
        self.assertEqual(att["written_answers"]["q3"]["marks_awarded"], 2.0)
        self.assertEqual(att["written_answers"]["q3"]["feedback"], "Well structured sentence.")

        # Student B cannot see Student A's attempt or feedback
        self.client.force_login(self.student_b_user)
        b_prog = self.client.get(reverse("api_learning_progress")).json()
        self.assertEqual(len(b_prog["attempts"]), 0)

    # 7. Written Quiz Evaluation Validation Rules
    def test_07_written_quiz_evaluation_validation(self):
        self.client.force_login(self.student_a_user)
        submit_res = self.client.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.published_quiz.id}),
            data=json.dumps({
                "answers": {
                    "q1": "She goes to work.",
                    "q2": "Scarce",
                    "q3": "Sample written response.",
                }
            }),
            content_type="application/json",
        )
        attempt_id = submit_res.json()["attempt_id"]
        eval_url = reverse("api_admin_learning_quiz_attempt_evaluate", kwargs={"pk": attempt_id})

        self.client.force_login(self.admin)

        # Negative marks rejected
        res_neg = self.client.patch(
            eval_url,
            data=json.dumps({"evaluations": {"q3": {"marks_awarded": -1, "feedback": "Invalid"}}}),
            content_type="application/json",
        )
        self.assertEqual(res_neg.status_code, 400)

        # Marks exceeding max_marks (3) rejected
        res_over = self.client.patch(
            eval_url,
            data=json.dumps({"evaluations": {"q3": {"marks_awarded": 4, "feedback": "Too high"}}}),
            content_type="application/json",
        )
        self.assertEqual(res_over.status_code, 400)

        # Unknown question ID rejected
        res_bad_q = self.client.patch(
            eval_url,
            data=json.dumps({"evaluations": {"q99": {"marks_awarded": 2, "feedback": "Unknown"}}}),
            content_type="application/json",
        )
        self.assertEqual(res_bad_q.status_code, 400)

    # 8. Re-Evaluation Guard (409 Conflict), Strict Confirmation, Reason & Audit Log
    def test_08_regrade_confirmation_reason_audit_and_recalculation(self):
        from .models import AuditLog

        # Student A submits mixed quiz (q1=2, q2=2, q3=3 -> total 7)
        self.client.force_login(self.student_a_user)
        submit_res = self.client.post(
            reverse("api_learning_quiz_submit", kwargs={"pk": self.published_quiz.id}),
            data=json.dumps({
                "answers": {
                    "q1": "She goes to work.",
                    "q2": "Scarce",
                    "q3": "Initial written response.",
                }
            }),
            content_type="application/json",
        )
        self.assertEqual(submit_res.status_code, 200)
        attempt_id = submit_res.json()["attempt_id"]
        eval_url = reverse("api_admin_learning_quiz_attempt_evaluate", kwargs={"pk": attempt_id})

        # First-time evaluation by admin: q3 = 3/3 -> 7/7 = 100% Passed
        self.client.force_login(self.admin)
        first_res = self.client.patch(
            eval_url,
            data=json.dumps({"evaluations": {"q3": {"marks_awarded": 3, "feedback": "Great job!"}}}),
            content_type="application/json",
        )
        self.assertEqual(first_res.status_code, 200)
        self.assertTrue(first_res.json()["passed"])

        # Student cannot regrade (403 Forbidden)
        self.client.force_login(self.student_a_user)
        student_regrade = self.client.patch(
            eval_url,
            data=json.dumps({
                "evaluations": {"q3": {"marks_awarded": 3, "feedback": "Hacked"}},
                "confirm_regrade": True,
                "correction_reason": "Student attempt",
            }),
            content_type="application/json",
        )
        self.assertEqual(student_regrade.status_code, 403)

        # Admin re-evaluating without confirmation -> 409 Conflict
        self.client.force_login(self.admin)
        conflict_res = self.client.patch(
            eval_url,
            data=json.dumps({"evaluations": {"q3": {"marks_awarded": 0, "feedback": "Silent overwrite"}}}),
            content_type="application/json",
        )
        self.assertEqual(conflict_res.status_code, 409)

        # Invalid confirmation values ("yes", 1, "true") -> 400 Bad Request
        for invalid_val in ("yes", 1, "true"):
            bad_confirm = self.client.patch(
                eval_url,
                data=json.dumps({
                    "evaluations": {"q3": {"marks_awarded": 0, "feedback": "Bad confirm"}},
                    "confirm_regrade": invalid_val,
                    "correction_reason": "Testing invalid bool",
                }),
                content_type="application/json",
            )
            self.assertEqual(bad_confirm.status_code, 400)

        # Missing correction_reason when confirm_regrade=True -> 400 Bad Request
        missing_reason = self.client.patch(
            eval_url,
            data=json.dumps({
                "evaluations": {"q3": {"marks_awarded": 0, "feedback": "Missing reason"}},
                "confirm_regrade": True,
                "correction_reason": "   ",
            }),
            content_type="application/json",
        )
        self.assertEqual(missing_reason.status_code, 400)

        # Authorized correction with confirm_regrade=True and correction_reason:
        # Change q3 from 3 -> 0 (total 4/7 = 57.1% < 70% pass_percentage -> Passed flips to False)
        regrade_res = self.client.patch(
            eval_url,
            data=json.dumps({
                "evaluations": {"q3": {"marks_awarded": 0, "feedback": "Off-topic answer on review."}},
                "confirm_regrade": True,
                "correction_reason": "Re-checked rubric criteria",
            }),
            content_type="application/json",
        )
        self.assertEqual(regrade_res.status_code, 200)
        regrade_data = regrade_res.json()
        self.assertEqual(regrade_data["score"], 4.0)
        self.assertEqual(regrade_data["total_marks"], 7.0)
        self.assertEqual(regrade_data["percentage"], 57.1)
        self.assertFalse(regrade_data["passed"])
        self.assertEqual(regrade_data["written_answers"]["q3"]["marks_awarded"], 0.0)
        self.assertEqual(regrade_data["written_answers"]["q3"]["feedback"], "Off-topic answer on review.")

        # Verify audit log recorded previous & new marks, feedback, admin identity, timestamp, reason
        audit = AuditLog.objects.filter(
            action="quiz_attempt_regraded",
            target_type="student_quiz_attempt",
            target_id=str(attempt_id),
        ).first()
        self.assertIsNotNone(audit)
        self.assertEqual(audit.metadata["correction_reason"], "Re-checked rubric criteria")
        self.assertEqual(audit.metadata["admin_identity"], self.admin.username)
        self.assertIn("timestamp", audit.metadata)
        change = audit.metadata["changes"][0]
        self.assertEqual(change["question_id"], "q3")
        self.assertEqual(change["previous_marks"], 3.0)
        self.assertEqual(change["new_marks"], 0.0)
        self.assertEqual(change["previous_feedback"], "Great job!")
        self.assertEqual(change["new_feedback"], "Off-topic answer on review.")
