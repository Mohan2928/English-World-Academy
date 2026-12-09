from decimal import Decimal, InvalidOperation
from django.db import transaction
from django.db.models import Q
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .audit import log_action
from .models import (
    AssessmentQuiz,
    AuditLog,
    CourseEnrollment,
    DifficultyLevel,
    GrammarLesson,
    ListeningComprehension,
    ReadingComprehension,
    StudentLearningProgress,
    StudentProfile,
    StudentQuizAttempt,
    VocabularyWord,
)
from .permissions import (
    IsAcademyAdmin,
    IsStudentPasswordCurrent,
    IsStudentTermsAgreed,
    is_admin_portal_user,
    student_must_agree_to_terms,
    student_must_change_password,
)
from .serializers import (
    AssessmentQuizListSerializer,
    AssessmentQuizSerializer,
    GrammarLessonSerializer,
    ListeningComprehensionSerializer,
    ReadingComprehensionSerializer,
    StudentLearningProgressSerializer,
    StudentQuizAttemptSerializer,
    VocabularyWordSerializer,
    compute_quiz_attempt_summary,
)


# =============================================================================
# Student Learning Helpers (Course-Level Approved Enrollment Enforcement)
# =============================================================================

_ACTIVITY_MODEL_MAP = {
    "grammar": GrammarLesson,
    "vocabulary": VocabularyWord,
    "reading": ReadingComprehension,
    "listening": ListeningComprehension,
}


def _get_student_and_approved_courses(user):
    """Return (StudentProfile, set[int]) of active approved course IDs for the authenticated student."""
    try:
        student = user.student_profile
    except StudentProfile.DoesNotExist:
        return None, set()
    approved_ids = set(
        CourseEnrollment.objects.filter(
            student=student,
            status=CourseEnrollment.Status.APPROVED,
            course__is_active=True,
        ).values_list("course_id", flat=True)
    )
    return student, approved_ids


def _apply_course_filter(request, queryset, approved_course_ids):
    """Filter queryset to published items in approved active courses, honoring optional ?course= filter."""
    qs = queryset.select_related("course").filter(
        course__isnull=False,
        course__is_active=True,
        course_id__in=approved_course_ids,
    )
    course_param = request.query_params.get("course", "").strip()
    if course_param:
        try:
            course_id = int(course_param)
            if course_id <= 0:
                raise ValueError
        except (ValueError, TypeError):
            return None, Response(
                {"detail": "Invalid course ID."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if course_id not in approved_course_ids:
            return None, Response(
                {"detail": "Approved enrollment in this course is required to access its learning content."},
                status=status.HTTP_403_FORBIDDEN,
            )
        qs = qs.filter(course_id=course_id)
    return qs, None


def _has_approved_course_access(obj, approved_course_ids):
    return bool(
        obj.course_id is not None
        and obj.course is not None
        and obj.course.is_active
        and obj.course_id in approved_course_ids
    )


def _approved_activity_ids_by_type(approved_course_ids):
    if not approved_course_ids:
        return {k: set() for k in _ACTIVITY_MODEL_MAP}
    return {
        act_type: set(
            model.objects.filter(
                is_published=True,
                course__isnull=False,
                course__is_active=True,
                course_id__in=approved_course_ids,
            ).values_list("id", flat=True)
        )
        for act_type, model in _ACTIVITY_MODEL_MAP.items()
    }


# =============================================================================
# Student Learning APIs (Authenticated Students + Approved Course Enrollment)
# =============================================================================

class StudentGrammarLessonListAPIView(APIView):
    """Lists published grammar lessons for the student's approved courses."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        queryset, err_res = _apply_course_filter(
            request, GrammarLesson.objects.filter(is_published=True), approved_ids
        )
        if err_res is not None:
            return err_res

        difficulty = request.query_params.get("difficulty", "").strip()
        topic = request.query_params.get("topic", "").strip()

        if difficulty:
            queryset = queryset.filter(difficulty=difficulty)
        if topic:
            queryset = queryset.filter(topic__icontains=topic)

        return Response(GrammarLessonSerializer(queryset, many=True).data)


class StudentGrammarLessonDetailAPIView(APIView):
    """View a single published grammar lesson if enrolled and approved in its course."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request, pk):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        lesson = get_object_or_404(GrammarLesson.objects.select_related("course"), pk=pk, is_published=True)
        if not _has_approved_course_access(lesson, approved_ids):
            return Response(
                {"detail": "Approved enrollment in this course is required to access this lesson."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(GrammarLessonSerializer(lesson).data)


class StudentVocabularyWordListAPIView(APIView):
    """Lists published vocabulary words for the student's approved courses."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        queryset, err_res = _apply_course_filter(
            request, VocabularyWord.objects.filter(is_published=True), approved_ids
        )
        if err_res is not None:
            return err_res

        difficulty = request.query_params.get("difficulty", "").strip()
        topic = request.query_params.get("topic", "").strip()

        if difficulty:
            queryset = queryset.filter(difficulty=difficulty)
        if topic:
            queryset = queryset.filter(topic__icontains=topic)

        return Response(VocabularyWordSerializer(queryset, many=True).data)


class StudentReadingComprehensionListAPIView(APIView):
    """Lists published reading passages for the student's approved courses."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        queryset, err_res = _apply_course_filter(
            request, ReadingComprehension.objects.filter(is_published=True), approved_ids
        )
        if err_res is not None:
            return err_res

        difficulty = request.query_params.get("difficulty", "").strip()
        if difficulty:
            queryset = queryset.filter(difficulty=difficulty)
        return Response(ReadingComprehensionSerializer(queryset, many=True).data)


class StudentReadingComprehensionDetailAPIView(APIView):
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request, pk):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        reading = get_object_or_404(ReadingComprehension.objects.select_related("course"), pk=pk, is_published=True)
        if not _has_approved_course_access(reading, approved_ids):
            return Response(
                {"detail": "Approved enrollment in this course is required to access this reading lesson."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(ReadingComprehensionSerializer(reading).data)


class StudentListeningComprehensionListAPIView(APIView):
    """Lists published listening exercises for the student's approved courses."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        queryset, err_res = _apply_course_filter(
            request, ListeningComprehension.objects.filter(is_published=True), approved_ids
        )
        if err_res is not None:
            return err_res

        difficulty = request.query_params.get("difficulty", "").strip()
        if difficulty:
            queryset = queryset.filter(difficulty=difficulty)
        return Response(ListeningComprehensionSerializer(queryset, many=True, context={"request": request}).data)


class StudentListeningAudioStreamAPIView(APIView):
    """Streams protected audio for enrolled approved students and admins."""
    permission_classes = (IsAuthenticated,)

    def get(self, request, pk):
        listening = get_object_or_404(ListeningComprehension.objects.select_related("course"), pk=pk)
        if not is_admin_portal_user(request.user):
            if student_must_change_password(request.user):
                return Response(
                    {"detail": "Password change required before accessing audio exercises."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if student_must_agree_to_terms(request.user):
                return Response(
                    {"detail": "You must agree to the Terms & Conditions and Privacy Policy before accessing audio exercises."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not listening.is_published:
                raise Http404("Audio lesson not found.")
            student, approved_ids = _get_student_and_approved_courses(request.user)
            if not student or not _has_approved_course_access(listening, approved_ids):
                return Response(
                    {"detail": "Approved enrollment in this course is required to access this audio lesson."},
                    status=status.HTTP_403_FORBIDDEN,
                )

        if not listening.audio_file:
            raise Http404("No audio file attached.")

        from .api_views import ranged_file_response
        file_path = listening.audio_file.path
        import os
        filename = os.path.basename(file_path)
        return ranged_file_response(
            file_path,
            request,
            content_type="audio/mpeg",
            filename=filename,
            as_attachment=False,
        )


class StudentAssessmentQuizListAPIView(APIView):
    """Lists published assessment quizzes for the student's approved courses."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        queryset, err_res = _apply_course_filter(
            request, AssessmentQuiz.objects.filter(is_published=True), approved_ids
        )
        if err_res is not None:
            return err_res

        category = request.query_params.get("category", "").strip()
        difficulty = request.query_params.get("difficulty", "").strip()
        if category:
            queryset = queryset.filter(category__icontains=category)
        if difficulty:
            queryset = queryset.filter(difficulty=difficulty)
        return Response(AssessmentQuizListSerializer(queryset, many=True).data)


class StudentAssessmentQuizDetailAPIView(APIView):
    """Retrieve quiz details for taking a quiz. Omits correct answers for integrity."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request, pk):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        quiz = get_object_or_404(AssessmentQuiz.objects.select_related("course"), pk=pk, is_published=True)
        if not _has_approved_course_access(quiz, approved_ids):
            return Response(
                {"detail": "Approved enrollment in this course is required to access this quiz."},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = AssessmentQuizSerializer(quiz).data
        # Sanitize questions: strip correct_answer and explanation before serving to student taking the quiz
        sanitized_questions = []
        for q in data.get("questions", []):
            q_copy = dict(q)
            q_copy.pop("correct_answer", None)
            q_copy.pop("explanation", None)
            sanitized_questions.append(q_copy)
        data["questions"] = sanitized_questions
        return Response(data)


@method_decorator(csrf_protect, name="dispatch")
class StudentQuizSubmitAPIView(APIView):
    """Submits student quiz answers, performs server-side auto-grading on MCQs, and records written answers."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def post(self, request, pk):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        quiz = get_object_or_404(AssessmentQuiz.objects.select_related("course"), pk=pk, is_published=True)
        if not _has_approved_course_access(quiz, approved_ids):
            return Response(
                {"detail": "Approved enrollment in this course is required to submit this quiz."},
                status=status.HTTP_403_FORBIDDEN,
            )
        raw_answers = request.data.get("answers", {})

        # Normalize answers to a dict mapping str(qid) -> student_answer
        submitted_answers = {}
        if isinstance(raw_answers, list):
            for item in raw_answers:
                if isinstance(item, dict) and "question_id" in item:
                    submitted_answers[str(item["question_id"])] = item.get("student_answer")
        elif isinstance(raw_answers, dict):
            submitted_answers = {str(k): v for k, v in raw_answers.items()}

        auto_score = Decimal("0.00")
        total_auto = Decimal("0.00")
        total_marks = Decimal("0.00")
        written_answers = {}
        has_written = False

        evaluations = {}
        graded_answers_list = []

        for q in quiz.questions:
            qid = str(q.get("id"))
            qtype = q.get("question_type", "mcq")
            marks = Decimal(str(q.get("marks", 1)))
            total_marks += marks

            user_ans = submitted_answers.get(qid)

            if qtype in ("mcq", "single_choice", "multiple_choice"):
                total_auto += marks
                correct_ans = str(q.get("correct_answer", "")).strip().lower()
                user_ans_str = str(user_ans or "").strip().lower()
                is_correct = bool(user_ans_str and user_ans_str == correct_ans)
                if is_correct:
                    auto_score += marks
                eval_data = {
                    "question_id": qid,
                    "prompt": q.get("prompt") or q.get("question", ""),
                    "question_type": qtype,
                    "student_answer": user_ans,
                    "is_correct": is_correct,
                    "correct_answer": q.get("correct_answer"),
                    "explanation": q.get("explanation", ""),
                    "marks_awarded": float(marks if is_correct else 0),
                    "max_marks": float(marks),
                }
                evaluations[qid] = eval_data
                graded_answers_list.append(eval_data)
            elif qtype == "written":
                has_written = True
                w_data = {
                    "question_id": qid,
                    "prompt": q.get("prompt") or q.get("question", ""),
                    "question_type": "written",
                    "student_answer": user_ans or "",
                    "is_correct": None,  # Pending instructor evaluation
                    "max_marks": float(marks),
                    "marks_awarded": None,
                    "status": "pending_evaluation",
                }
                written_answers[qid] = w_data
                graded_answers_list.append(w_data)

        # Calculate pass/fail (pending if written answers await manual evaluation)
        auto_percent = (auto_score / total_auto * 100) if total_auto > 0 else 0
        passed = False if has_written else (auto_percent >= quiz.pass_percentage)

        attempt = StudentQuizAttempt.objects.create(
            student=student,
            quiz=quiz,
            answers=submitted_answers,
            auto_graded_score=auto_score,
            total_auto_marks=total_auto,
            written_answers=written_answers,
            is_fully_evaluated=not has_written,
            passed=passed,
        )

        return Response({
            "attempt_id": attempt.id,
            "score": float(auto_score),
            "total_marks": float(total_marks),
            "auto_graded_score": float(auto_score),
            "total_auto_marks": float(total_auto),
            "percentage": round(float(auto_percent), 1),
            "auto_percentage": round(float(auto_percent), 1),
            "pass_percentage": quiz.pass_percentage,
            "passed": passed,
            "is_fully_evaluated": not has_written,
            "has_written_answers": has_written,
            "evaluations": evaluations,
            "graded_answers": graded_answers_list,
            "submitted_at": attempt.submitted_at,
        }, status=status.HTTP_200_OK)


class StudentProgressAPIView(APIView):
    """View and record student learning progress and activity completion."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        allowed_by_type = _approved_activity_ids_by_type(approved_ids)
        progress_filter = Q(pk__in=[])
        for act_type, act_ids in allowed_by_type.items():
            if act_ids:
                progress_filter |= Q(activity_type=act_type, activity_id__in=act_ids)

        progress_qs = StudentLearningProgress.objects.filter(student=student).filter(progress_filter)
        attempts_qs = StudentQuizAttempt.objects.filter(
            student=student,
            quiz__course__isnull=False,
            quiz__course__is_active=True,
            quiz__course_id__in=approved_ids,
        ).select_related("quiz", "quiz__course")

        stats = {
            "grammar_completed": progress_qs.filter(activity_type="grammar").count(),
            "vocabulary_completed": progress_qs.filter(activity_type="vocabulary").count(),
            "reading_completed": progress_qs.filter(activity_type="reading").count(),
            "listening_completed": progress_qs.filter(activity_type="listening").count(),
            "total_quiz_attempts": attempts_qs.count(),
            "quizzes_taken": attempts_qs.count(),
            "quizzes_passed": attempts_qs.filter(passed=True).count(),
        }

        recent_attempts = StudentQuizAttemptSerializer(attempts_qs[:20], many=True).data

        return Response({
            "stats": stats,
            "completed_counts": stats,
            "attempts": recent_attempts,
            "recent_quiz_attempts": recent_attempts,
            "progress_records": StudentLearningProgressSerializer(progress_qs[:50], many=True).data,
        })

    def post(self, request):
        student, approved_ids = _get_student_and_approved_courses(request.user)
        if not student:
            return Response({"detail": "Student profile required."}, status=status.HTTP_403_FORBIDDEN)

        activity_type = request.data.get("activity_type")
        activity_id = request.data.get("activity_id")
        score = request.data.get("score")

        if activity_type not in _ACTIVITY_MODEL_MAP or not activity_id:
            return Response({"detail": "Invalid activity type or ID."}, status=status.HTTP_400_BAD_REQUEST)

        target_model = _ACTIVITY_MODEL_MAP[activity_type]
        activity_obj = get_object_or_404(
            target_model.objects.select_related("course"), pk=activity_id, is_published=True
        )
        if not _has_approved_course_access(activity_obj, approved_ids):
            return Response(
                {"detail": "Approved enrollment in this course is required to record progress."},
                status=status.HTTP_403_FORBIDDEN,
            )

        progress, created = StudentLearningProgress.objects.update_or_create(
            student=student,
            activity_type=activity_type,
            activity_id=activity_id,
            defaults={"score": Decimal(str(score)) if score is not None else None},
        )

        return Response(
            StudentLearningProgressSerializer(progress).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


# =============================================================================
# Admin Learning Content Management APIs (Protected by IsAcademyAdmin)
# =============================================================================

@method_decorator(csrf_protect, name="dispatch")
class AdminGrammarLessonListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        lessons = GrammarLesson.objects.select_related("course").all().order_by("difficulty", "topic", "title")
        return Response(GrammarLessonSerializer(lessons, many=True).data)

    def post(self, request):
        serializer = GrammarLessonSerializer(data=request.data, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        lesson = serializer.save()
        log_action(actor=request.user, action="grammar_lesson_created", target_type="grammar", target_id=str(lesson.id), summary=f"Grammar lesson '{lesson.title}' created")
        return Response(GrammarLessonSerializer(lesson).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminGrammarLessonDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request, pk):
        lesson = get_object_or_404(GrammarLesson.objects.select_related("course"), pk=pk)
        return Response(GrammarLessonSerializer(lesson).data)

    def patch(self, request, pk):
        lesson = get_object_or_404(GrammarLesson.objects.select_related("course"), pk=pk)
        serializer = GrammarLessonSerializer(lesson, data=request.data, partial=True, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        log_action(actor=request.user, action="grammar_lesson_updated", target_type="grammar", target_id=str(updated.id), summary=f"Grammar lesson '{updated.title}' updated")
        return Response(GrammarLessonSerializer(updated).data)

    def delete(self, request, pk):
        lesson = get_object_or_404(GrammarLesson, pk=pk)
        title = lesson.title
        lesson.delete()
        log_action(actor=request.user, action="grammar_lesson_deleted", target_type="grammar", target_id=str(pk), summary=f"Grammar lesson '{title}' deleted")
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class AdminVocabularyWordListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        words = VocabularyWord.objects.select_related("course").all().order_by("difficulty", "topic", "word")
        return Response(VocabularyWordSerializer(words, many=True).data)

    def post(self, request):
        serializer = VocabularyWordSerializer(data=request.data, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        word = serializer.save()
        log_action(actor=request.user, action="vocabulary_word_created", target_type="vocabulary", target_id=str(word.id), summary=f"Vocabulary word '{word.word}' added")
        return Response(VocabularyWordSerializer(word).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminVocabularyWordDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request, pk):
        word = get_object_or_404(VocabularyWord.objects.select_related("course"), pk=pk)
        return Response(VocabularyWordSerializer(word).data)

    def patch(self, request, pk):
        word = get_object_or_404(VocabularyWord.objects.select_related("course"), pk=pk)
        serializer = VocabularyWordSerializer(word, data=request.data, partial=True, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(VocabularyWordSerializer(updated).data)

    def delete(self, request, pk):
        word = get_object_or_404(VocabularyWord, pk=pk)
        word.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class AdminReadingComprehensionListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        readings = ReadingComprehension.objects.select_related("course").all().order_by("difficulty", "title")
        return Response(ReadingComprehensionSerializer(readings, many=True).data)

    def post(self, request):
        serializer = ReadingComprehensionSerializer(data=request.data, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        reading = serializer.save()
        return Response(ReadingComprehensionSerializer(reading).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminReadingComprehensionDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request, pk):
        reading = get_object_or_404(ReadingComprehension.objects.select_related("course"), pk=pk)
        return Response(ReadingComprehensionSerializer(reading).data)

    def patch(self, request, pk):
        reading = get_object_or_404(ReadingComprehension.objects.select_related("course"), pk=pk)
        serializer = ReadingComprehensionSerializer(reading, data=request.data, partial=True, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        return Response(ReadingComprehensionSerializer(serializer.save()).data)

    def delete(self, request, pk):
        reading = get_object_or_404(ReadingComprehension, pk=pk)
        reading.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class AdminListeningComprehensionListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request):
        listenings = ListeningComprehension.objects.select_related("course").all().order_by("difficulty", "title")
        return Response(ListeningComprehensionSerializer(listenings, many=True, context={"request": request}).data)

    def post(self, request):
        serializer = ListeningComprehensionSerializer(data=request.data, context={"request": request, "require_active_course": True})
        serializer.is_valid(raise_exception=True)
        listening = serializer.save()
        return Response(ListeningComprehensionSerializer(listening, context={"request": request}).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminListeningComprehensionDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request, pk):
        listening = get_object_or_404(ListeningComprehension.objects.select_related("course"), pk=pk)
        return Response(ListeningComprehensionSerializer(listening, context={"request": request}).data)

    def patch(self, request, pk):
        listening = get_object_or_404(ListeningComprehension.objects.select_related("course"), pk=pk)
        serializer = ListeningComprehensionSerializer(listening, data=request.data, partial=True, context={"request": request, "require_active_course": True})
        serializer.is_valid(raise_exception=True)
        return Response(ListeningComprehensionSerializer(serializer.save(), context={"request": request}).data)

    def delete(self, request, pk):
        listening = get_object_or_404(ListeningComprehension, pk=pk)
        listening.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="dispatch")
class AdminAssessmentQuizListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        quizzes = AssessmentQuiz.objects.select_related("course").all().order_by("-created_at")
        return Response(AssessmentQuizSerializer(quizzes, many=True).data)

    def post(self, request):
        serializer = AssessmentQuizSerializer(data=request.data, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        quiz = serializer.save()
        return Response(AssessmentQuizSerializer(quiz).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminAssessmentQuizDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request, pk):
        quiz = get_object_or_404(AssessmentQuiz.objects.select_related("course"), pk=pk)
        return Response(AssessmentQuizSerializer(quiz).data)

    def patch(self, request, pk):
        quiz = get_object_or_404(AssessmentQuiz.objects.select_related("course"), pk=pk)
        serializer = AssessmentQuizSerializer(quiz, data=request.data, partial=True, context={"require_active_course": True})
        serializer.is_valid(raise_exception=True)
        return Response(AssessmentQuizSerializer(serializer.save()).data)

    def delete(self, request, pk):
        quiz = get_object_or_404(AssessmentQuiz, pk=pk)
        quiz.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminStudentQuizAttemptsListAPIView(APIView):
    """Allows administrators to view all student quiz attempts and results."""
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        attempts = StudentQuizAttempt.objects.all().select_related("student", "quiz", "quiz__course")
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter == "pending":
            attempts = attempts.filter(is_fully_evaluated=False)
        elif status_filter == "evaluated":
            attempts = attempts.filter(is_fully_evaluated=True)
        attempts = attempts[:100]

        data = []
        for a in attempts:
            summary = compute_quiz_attempt_summary(a)
            data.append({
                "id": a.id,
                "student_id": a.student_id,
                "student_name": a.student.full_name,
                "student_email": a.student.email,
                "quiz_id": a.quiz_id,
                "quiz_title": a.quiz.title,
                "course_name": a.quiz.course.name if a.quiz.course else None,
                "pass_percentage": a.quiz.pass_percentage,
                "auto_graded_score": summary["auto_graded_score"],
                "total_auto_marks": summary["total_auto_marks"],
                "written_score": summary["written_score"],
                "total_written_marks": summary["total_written_marks"],
                "score": summary["score"],
                "total_marks": summary["total_marks"],
                "percentage": summary["percentage"],
                "passed": a.passed,
                "is_fully_evaluated": a.is_fully_evaluated,
                "evaluation_status": summary["evaluation_status"],
                "has_written_answers": summary["has_written_answers"],
                "written_answers": a.written_answers,
                "submitted_at": a.submitted_at,
            })
        return Response(data)


@method_decorator(csrf_protect, name="dispatch")
class AdminQuizAttemptEvaluateAPIView(APIView):
    """Allows administrators to assign marks and written feedback for pending written quiz answers."""
    permission_classes = (IsAcademyAdmin,)

    @transaction.atomic
    def patch(self, request, pk):
        attempt = get_object_or_404(StudentQuizAttempt.objects.select_related("student", "quiz", "quiz__course"), pk=pk)
        written_map = dict(attempt.written_answers) if isinstance(attempt.written_answers, dict) else {}
        if not written_map:
            return Response(
                {"detail": "This quiz attempt does not contain written answers to evaluate."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_evals = request.data.get("evaluations")
        eval_items = {}
        if isinstance(raw_evals, dict):
            eval_items = {str(k): v for k, v in raw_evals.items()}
        elif isinstance(raw_evals, list):
            for item in raw_evals:
                if isinstance(item, dict) and "question_id" in item:
                    eval_items[str(item["question_id"])] = item
        else:
            return Response(
                {"detail": "Provide 'evaluations' mapping question IDs to marks_awarded and feedback."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not eval_items:
            return Response(
                {"detail": "At least one written question evaluation is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "confirm_regrade" in request.data and not isinstance(request.data.get("confirm_regrade"), bool):
            return Response(
                {"detail": "confirm_regrade must be a boolean (true or false)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        confirm_regrade = request.data.get("confirm_regrade") is True
        correction_reason = str(request.data.get("correction_reason") or "").strip()[:500]

        now_iso = timezone.now().isoformat()
        evaluator = request.user.username or str(request.user.pk)

        for qid, payload in eval_items.items():
            if qid not in written_map:
                return Response(
                    {"detail": f"Question '{qid}' is not a written question in this attempt."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not isinstance(payload, dict):
                return Response(
                    {"detail": f"Invalid evaluation payload for question '{qid}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            raw_marks = payload.get("marks_awarded")
            if raw_marks is None or raw_marks == "":
                return Response(
                    {"detail": f"marks_awarded is required for question '{qid}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                marks_val = Decimal(str(raw_marks))
            except (InvalidOperation, ValueError):
                return Response(
                    {"detail": f"marks_awarded must be a valid number for question '{qid}'."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            max_marks = Decimal(str(written_map[qid].get("max_marks") or 0))
            if marks_val < 0 or marks_val > max_marks:
                return Response(
                    {"detail": f"Marks for question '{qid}' must be between 0 and {float(max_marks)}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        already_evaluated_qids = [
            qid
            for qid in eval_items
            if isinstance(written_map.get(qid), dict) and written_map[qid].get("status") == "evaluated"
        ]
        if already_evaluated_qids:
            if not confirm_regrade:
                return Response(
                    {
                        "detail": "One or more written answers have already been evaluated. Explicit confirmation (confirm_regrade=true) and a correction_reason are required to overwrite existing marks.",
                        "already_evaluated_questions": already_evaluated_qids,
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            if not correction_reason:
                return Response(
                    {"detail": "A correction_reason is required when re-evaluating previously graded answers."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        regrade_changes = []
        for qid, payload in eval_items.items():
            marks_val = Decimal(str(payload.get("marks_awarded")))
            feedback = str(payload.get("feedback") or "").strip()[:2000]
            if qid in already_evaluated_qids:
                regrade_changes.append({
                    "question_id": qid,
                    "previous_marks": written_map[qid].get("marks_awarded"),
                    "new_marks": float(marks_val),
                    "previous_feedback": written_map[qid].get("feedback", ""),
                    "new_feedback": feedback,
                })
            updated_entry = dict(written_map[qid])
            updated_entry["marks_awarded"] = float(marks_val)
            updated_entry["feedback"] = feedback
            updated_entry["status"] = "evaluated"
            updated_entry["is_correct"] = marks_val > 0
            updated_entry["evaluated_at"] = now_iso
            updated_entry["evaluated_by"] = evaluator
            written_map[qid] = updated_entry

        all_evaluated = all(
            isinstance(v, dict) and v.get("status") == "evaluated" and v.get("marks_awarded") is not None
            for v in written_map.values()
        )

        attempt.written_answers = written_map
        attempt.is_fully_evaluated = all_evaluated

        summary = compute_quiz_attempt_summary(attempt)
        if all_evaluated:
            attempt.passed = summary["percentage"] >= attempt.quiz.pass_percentage
        else:
            attempt.passed = False

        attempt.save(update_fields=["written_answers", "is_fully_evaluated", "passed"])

        if regrade_changes:
            log_action(
                actor=request.user,
                action="quiz_attempt_regraded",
                target_type="student_quiz_attempt",
                target_id=attempt.id,
                summary=f"Re-evaluated written quiz attempt #{attempt.id} for {attempt.student.full_name}",
                metadata={
                    "quiz_id": attempt.quiz_id,
                    "admin_identity": evaluator,
                    "timestamp": now_iso,
                    "correction_reason": correction_reason,
                    "changes": regrade_changes,
                    "score": summary["score"],
                    "total_marks": summary["total_marks"],
                    "passed": attempt.passed,
                },
            )
        else:
            log_action(
                actor=request.user,
                action="quiz_attempt_evaluated",
                target_type="student_quiz_attempt",
                target_id=attempt.id,
                summary=f"Evaluated written quiz attempt #{attempt.id} for {attempt.student.full_name}",
                metadata={"quiz_id": attempt.quiz_id, "score": summary["score"], "total_marks": summary["total_marks"], "passed": attempt.passed},
            )

        return Response({
            "id": attempt.id,
            "student_id": attempt.student_id,
            "student_name": attempt.student.full_name,
            "quiz_id": attempt.quiz_id,
            "quiz_title": attempt.quiz.title,
            "course_name": attempt.quiz.course.name if attempt.quiz.course else None,
            "pass_percentage": attempt.quiz.pass_percentage,
            "auto_graded_score": summary["auto_graded_score"],
            "total_auto_marks": summary["total_auto_marks"],
            "written_score": summary["written_score"],
            "total_written_marks": summary["total_written_marks"],
            "score": summary["score"],
            "total_marks": summary["total_marks"],
            "percentage": summary["percentage"],
            "passed": attempt.passed,
            "is_fully_evaluated": attempt.is_fully_evaluated,
            "evaluation_status": summary["evaluation_status"],
            "has_written_answers": summary["has_written_answers"],
            "written_answers": attempt.written_answers,
            "submitted_at": attempt.submitted_at,
        })
