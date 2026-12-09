import csv
import io
from datetime import datetime, time
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    AssessmentQuiz,
    Contact,
    Course,
    CourseEnrollment,
    GrammarLesson,
    ListeningComprehension,
    ReadingComprehension,
    Review,
    StudentLearningProgress,
    StudentProfile,
    StudentQuizAttempt,
    VocabularyWord,
)
from .pdf_export import build_tabular_pdf
from .permissions import IsAcademyAdmin

User = get_user_model()


def parse_date_range(request):
    """Parses optional start_date and end_date (YYYY-MM-DD) query parameters."""
    start_str = request.query_params.get("start_date", "").strip()
    end_str = request.query_params.get("end_date", "").strip()
    start_dt, end_dt = None, None

    if start_str:
        try:
            d = datetime.strptime(start_str, "%Y-%m-%d").date()
            start_dt = timezone.make_aware(datetime.combine(d, time.min))
        except ValueError:
            pass

    if end_str:
        try:
            d = datetime.strptime(end_str, "%Y-%m-%d").date()
            end_dt = timezone.make_aware(datetime.combine(d, time.max))
        except ValueError:
            pass

    return start_dt, end_dt


# =============================================================================
# 1. Overall Dashboard Analytics & Reports API
# =============================================================================

class AdminReportsOverviewAPIView(APIView):
    """
    Returns aggregated KPI metrics and date-wise trends across students, courses,
    learning activities, quizzes, enquiries, and reviews.
    Restricted strictly to academy administrators.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        start_dt, end_dt = parse_date_range(request)

        # Base querysets
        student_qs = StudentProfile.objects.select_related("user")
        enrollment_qs = CourseEnrollment.objects.select_related("course")
        learning_qs = StudentLearningProgress.objects.all()
        attempt_qs = StudentQuizAttempt.objects.select_related("quiz")
        enquiry_qs = Contact.objects.all()
        review_qs = Review.objects.all()

        # Date range filtering if provided
        if start_dt:
            student_qs = student_qs.filter(user__date_joined__gte=start_dt)
            enrollment_qs = enrollment_qs.filter(enrolled_at__gte=start_dt)
            learning_qs = learning_qs.filter(completed_at__gte=start_dt)
            attempt_qs = attempt_qs.filter(submitted_at__gte=start_dt)
            enquiry_qs = enquiry_qs.filter(created_at__gte=start_dt)
            review_qs = review_qs.filter(created_at__gte=start_dt)

        if end_dt:
            student_qs = student_qs.filter(user__date_joined__lte=end_dt)
            enrollment_qs = enrollment_qs.filter(enrolled_at__lte=end_dt)
            learning_qs = learning_qs.filter(completed_at__lte=end_dt)
            attempt_qs = attempt_qs.filter(submitted_at__lte=end_dt)
            enquiry_qs = enquiry_qs.filter(created_at__lte=end_dt)
            review_qs = review_qs.filter(created_at__lte=end_dt)

        # 1. Students overview
        total_students_all_time = StudentProfile.objects.count()
        total_active_students = StudentProfile.objects.filter(user__is_active=True).count()
        total_inactive_students = StudentProfile.objects.filter(user__is_active=False).count()
        new_students_in_period = student_qs.count()

        # Registration trend (last 14 active days or in range)
        reg_trends = (
            student_qs.annotate(date=TruncDate("user__date_joined"))
            .values("date")
            .annotate(count=Count("id"))
            .order_by("date")
        )
        student_timeline = [
            {"date": str(item["date"]), "count": item["count"]}
            for item in reg_trends if item["date"]
        ]

        # 2. Courses overview
        total_courses = Course.objects.count()
        active_courses = Course.objects.filter(is_active=True).count()
        total_enrollments = enrollment_qs.count()
        approved_enrollments = enrollment_qs.filter(status=CourseEnrollment.Status.APPROVED).count()
        pending_enrollments = enrollment_qs.filter(status=CourseEnrollment.Status.PENDING).count()
        rejected_enrollments = enrollment_qs.filter(status=CourseEnrollment.Status.REJECTED).count()

        # Popular courses
        popular_courses_qs = (
            Course.objects.annotate(enrollment_count=Count("enrollments"))
            .order_by("-enrollment_count")[:6]
        )
        popular_courses = [
            {
                "id": c.id,
                "name": c.name,
                "category": c.get_category_display() if hasattr(c, "get_category_display") else c.category,
                "is_active": c.is_active,
                "enrollment_count": c.enrollment_count,
            }
            for c in popular_courses_qs
        ]

        # 3. Learning & Quiz overview
        grammar_completions = learning_qs.filter(activity_type="grammar").count()
        vocab_mastered = learning_qs.filter(activity_type="vocabulary").count()
        reading_completions = learning_qs.filter(activity_type="reading").count()
        listening_completions = learning_qs.filter(activity_type="listening").count()

        total_quiz_attempts = attempt_qs.count()
        quizzes_passed = attempt_qs.filter(passed=True).count()
        quizzes_failed = attempt_qs.filter(passed=False).count()
        quiz_pass_rate = round((quizzes_passed / total_quiz_attempts * 100), 1) if total_quiz_attempts > 0 else 0.0

        avg_quiz_score_agg = attempt_qs.aggregate(avg_score=Avg("auto_graded_score"))
        avg_quiz_score = round(float(avg_quiz_score_agg["avg_score"] or 0), 1)

        # 4. Enquiries overview
        total_enquiries = enquiry_qs.count()
        enquiries_new = enquiry_qs.filter(status=Contact.Status.NEW).count()
        enquiries_in_progress = enquiry_qs.filter(status=Contact.Status.IN_PROGRESS).count()
        enquiries_resolved = enquiry_qs.filter(status=Contact.Status.RESOLVED).count()
        enquiries_archived = enquiry_qs.filter(status=Contact.Status.ARCHIVED).count()

        # 5. Reviews overview
        total_reviews = review_qs.count()
        approved_reviews = review_qs.filter(approved=True).count()
        pending_reviews = review_qs.filter(approved=False).count()
        avg_rating_agg = review_qs.filter(approved=True).aggregate(avg=Avg("rating"))
        average_rating = round(float(avg_rating_agg["avg"] or 0), 1)

        return Response({
            "students": {
                "total": total_students_all_time,
                "active": total_active_students,
                "inactive": total_inactive_students,
                "new_in_period": new_students_in_period,
                "timeline": student_timeline,
            },
            "courses": {
                "total": total_courses,
                "active": active_courses,
                "total_enrollments": total_enrollments,
                "approved_enrollments": approved_enrollments,
                "pending_enrollments": pending_enrollments,
                "rejected_enrollments": rejected_enrollments,
                "popular_courses": popular_courses,
            },
            "learning": {
                "grammar_completions": grammar_completions,
                "vocabulary_mastered": vocab_mastered,
                "reading_completions": reading_completions,
                "listening_completions": listening_completions,
                "total_quiz_attempts": total_quiz_attempts,
                "quizzes_passed": quizzes_passed,
                "quizzes_failed": quizzes_failed,
                "pass_rate": quiz_pass_rate,
                "average_score": avg_quiz_score,
            },
            "enquiries": {
                "total": total_enquiries,
                "new": enquiries_new,
                "in_progress": enquiries_in_progress,
                "resolved": enquiries_resolved,
                "archived": enquiries_archived,
            },
            "reviews": {
                "total": total_reviews,
                "approved": approved_reviews,
                "pending": pending_reviews,
                "average_rating": average_rating,
            },
            "filters": {
                "start_date": request.query_params.get("start_date", ""),
                "end_date": request.query_params.get("end_date", ""),
            },
        })


# =============================================================================
# 2. Detailed Student Reports API
# =============================================================================

class AdminReportsStudentsAPIView(APIView):
    """
    Detailed student metrics, registration timeline, and admission records.
    Supports filtering by active status, date range, and search query.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        start_dt, end_dt = parse_date_range(request)
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "all").strip().lower()

        qs = StudentProfile.objects.select_related("user").prefetch_related("enrollments__course")

        if start_dt:
            qs = qs.filter(user__date_joined__gte=start_dt)
        if end_dt:
            qs = qs.filter(user__date_joined__lte=end_dt)

        if status_filter == "active":
            qs = qs.filter(user__is_active=True)
        elif status_filter == "inactive":
            qs = qs.filter(user__is_active=False)

        if search:
            qs = qs.filter(
                Q(full_name__icontains=search) |
                Q(email__icontains=search) |
                Q(phone__icontains=search)
            )

        total_matching = qs.count()
        active_count = qs.filter(user__is_active=True).count()
        inactive_count = qs.filter(user__is_active=False).count()

        # Date-wise registration trend
        trend_qs = (
            qs.annotate(date=TruncDate("user__date_joined"))
            .values("date")
            .annotate(count=Count("id"))
            .order_by("date")
        )
        timeline = [{"date": str(item["date"]), "count": item["count"]} for item in trend_qs if item["date"]]

        # Detailed admission info for students (capped at 100 for responsive loading)
        students_data = []
        for s in qs.order_by("-user__date_joined")[:100]:
            approved_courses = [
                e.course.name for e in s.enrollments.all()
                if e.status == CourseEnrollment.Status.APPROVED
            ]
            pending_courses = [
                e.course.name for e in s.enrollments.all()
                if e.status == CourseEnrollment.Status.PENDING
            ]
            students_data.append({
                "id": s.id,
                "full_name": s.full_name,
                "email": s.email,
                "phone": s.phone,
                "is_active": s.user.is_active,
                "date_joined": s.user.date_joined.isoformat() if s.user.date_joined else None,
                "approved_courses": approved_courses,
                "pending_courses": pending_courses,
                "total_enrollments": s.enrollments.count(),
            })

        return Response({
            "summary": {
                "total_matching": total_matching,
                "active_students": active_count,
                "inactive_students": inactive_count,
            },
            "timeline": timeline,
            "students": students_data,
        })


# =============================================================================
# 3. Detailed Course Reports API
# =============================================================================

class AdminReportsCoursesAPIView(APIView):
    """
    Course reports: course popularity, enrollment status distributions,
    and date-wise enrollment timelines.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        start_dt, end_dt = parse_date_range(request)

        enrollments = CourseEnrollment.objects.select_related("course", "student")
        if start_dt:
            enrollments = enrollments.filter(enrolled_at__gte=start_dt)
        if end_dt:
            enrollments = enrollments.filter(enrolled_at__lte=end_dt)

        total_enrollments = enrollments.count()
        approved = enrollments.filter(status=CourseEnrollment.Status.APPROVED).count()
        pending = enrollments.filter(status=CourseEnrollment.Status.PENDING).count()
        rejected = enrollments.filter(status=CourseEnrollment.Status.REJECTED).count()

        # Date-wise enrollment trend
        trend_qs = (
            enrollments.annotate(date=TruncDate("enrolled_at"))
            .values("date")
            .annotate(count=Count("id"))
            .order_by("date")
        )
        timeline = [{"date": str(item["date"]), "count": item["count"]} for item in trend_qs if item["date"]]

        # Course-wise breakdown with fee visible only to authorized admin
        courses = Course.objects.all().order_by("name")
        course_stats = []
        for c in courses:
            c_enrollments = enrollments.filter(course=c)
            course_stats.append({
                "id": c.id,
                "name": c.name,
                "category": c.get_category_display() if hasattr(c, "get_category_display") else c.category,
                "duration": c.duration,
                "fee": float(c.fee) if c.fee is not None else None,
                "is_active": c.is_active,
                "total_enrollments": c_enrollments.count(),
                "approved_enrollments": c_enrollments.filter(status=CourseEnrollment.Status.APPROVED).count(),
                "pending_enrollments": c_enrollments.filter(status=CourseEnrollment.Status.PENDING).count(),
                "rejected_enrollments": c_enrollments.filter(status=CourseEnrollment.Status.REJECTED).count(),
            })

        # Sort courses by total_enrollments descending
        course_stats.sort(key=lambda x: x["total_enrollments"], reverse=True)

        enrollment_status = request.query_params.get("enrollment_status", "all").strip().lower()
        filtered_enrollments = enrollments
        if enrollment_status in (
            CourseEnrollment.Status.APPROVED,
            CourseEnrollment.Status.PENDING,
            CourseEnrollment.Status.REJECTED,
        ):
            filtered_enrollments = filtered_enrollments.filter(status=enrollment_status)

        enrollment_records = [
            {
                "id": e.id,
                "student_id": e.student_id,
                "student_name": e.student.full_name,
                "student_email": e.student.email,
                "course_id": e.course_id,
                "course_name": e.course.name,
                "status": e.status,
                "enrolled_at": e.enrolled_at.isoformat() if e.enrolled_at else None,
            }
            for e in filtered_enrollments.order_by("-enrolled_at")[:200]
        ]

        return Response({
            "summary": {
                "total_courses": Course.objects.count(),
                "active_courses": Course.objects.filter(is_active=True).count(),
                "total_enrollments": total_enrollments,
                "approved_enrollments": approved,
                "pending_enrollments": pending,
                "rejected_enrollments": rejected,
            },
            "timeline": timeline,
            "courses": course_stats,
            "enrollments": enrollment_records,
        })


# =============================================================================
# 4. Detailed Learning & Quiz Performance Reports API
# =============================================================================

class AdminReportsLearningAPIView(APIView):
    """
    Module 9 Learning metrics: Activity completions, Quiz performance averages,
    pass percentages, and student attempt logs. Never leaks answers.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        start_dt, end_dt = parse_date_range(request)

        progress_qs = StudentLearningProgress.objects.all()
        attempt_qs = StudentQuizAttempt.objects.select_related("quiz", "student")

        if start_dt:
            progress_qs = progress_qs.filter(completed_at__gte=start_dt)
            attempt_qs = attempt_qs.filter(submitted_at__gte=start_dt)
        if end_dt:
            progress_qs = progress_qs.filter(completed_at__lte=end_dt)
            attempt_qs = attempt_qs.filter(submitted_at__lte=end_dt)

        # Activity Breakdown
        activity_counts = {
            "grammar": progress_qs.filter(activity_type="grammar").count(),
            "vocabulary": progress_qs.filter(activity_type="vocabulary").count(),
            "reading": progress_qs.filter(activity_type="reading").count(),
            "listening": progress_qs.filter(activity_type="listening").count(),
        }

        # Quiz-wise performance statistics
        quizzes = AssessmentQuiz.objects.all().order_by("title")
        quiz_performance = []
        for q in quizzes:
            q_attempts = attempt_qs.filter(quiz=q)
            q_total = q_attempts.count()
            q_passed = q_attempts.filter(passed=True).count()
            q_failed = q_attempts.filter(passed=False).count()
            avg_score = q_attempts.aggregate(avg=Avg("auto_graded_score"))["avg"] or 0
            avg_total = q_attempts.aggregate(avg=Avg("total_auto_marks"))["avg"] or 0

            quiz_performance.append({
                "quiz_id": q.id,
                "title": q.title,
                "difficulty": q.difficulty,
                "pass_percentage": q.pass_percentage,
                "total_attempts": q_total,
                "passed_attempts": q_passed,
                "failed_attempts": q_failed,
                "pass_rate": round((q_passed / q_total * 100), 1) if q_total > 0 else 0.0,
                "average_score": round(float(avg_score), 1),
                "total_marks": round(float(avg_total), 1),
                "is_published": q.is_published,
            })

        # Overall Quiz Stats
        total_attempts = attempt_qs.count()
        total_passed = attempt_qs.filter(passed=True).count()
        total_failed = attempt_qs.filter(passed=False).count()
        overall_pass_rate = round((total_passed / total_attempts * 100), 1) if total_attempts > 0 else 0.0

        # Recent attempts log (sanitized: student name, score, percentage, date; NO correct answers)
        recent_attempts = []
        for att in attempt_qs.order_by("-submitted_at")[:50]:
            pct = 0.0
            if att.total_auto_marks and att.total_auto_marks > 0:
                pct = round(float(att.auto_graded_score / att.total_auto_marks * 100), 1)

            recent_attempts.append({
                "id": att.id,
                "student_name": att.student.full_name,
                "student_email": att.student.email,
                "quiz_title": att.quiz.title,
                "score": float(att.auto_graded_score),
                "total_marks": float(att.total_auto_marks),
                "percentage": pct,
                "passed": att.passed,
                "is_fully_evaluated": att.is_fully_evaluated,
                "submitted_at": att.submitted_at.isoformat() if att.submitted_at else None,
            })

        return Response({
            "summary": {
                "total_activities_completed": progress_qs.count(),
                "activity_counts": activity_counts,
                "total_quiz_attempts": total_attempts,
                "passed_quiz_attempts": total_passed,
                "failed_quiz_attempts": total_failed,
                "overall_pass_rate": overall_pass_rate,
            },
            "quiz_performance": quiz_performance,
            "recent_attempts": recent_attempts,
        })


# =============================================================================
# 5. Enquiries & Reviews Reports API
# =============================================================================

class AdminReportsEnquiriesReviewsAPIView(APIView):
    """
    Enquiry volume & status statistics, and review rating analysis.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        start_dt, end_dt = parse_date_range(request)

        enquiry_qs = Contact.objects.all()
        review_qs = Review.objects.all()

        if start_dt:
            enquiry_qs = enquiry_qs.filter(created_at__gte=start_dt)
            review_qs = review_qs.filter(created_at__gte=start_dt)
        if end_dt:
            enquiry_qs = enquiry_qs.filter(created_at__lte=end_dt)
            review_qs = review_qs.filter(created_at__lte=end_dt)

        # Enquiries breakdown
        total_enquiries = enquiry_qs.count()
        new_count = enquiry_qs.filter(status=Contact.Status.NEW).count()
        in_progress_count = enquiry_qs.filter(status=Contact.Status.IN_PROGRESS).count()
        resolved_count = enquiry_qs.filter(status=Contact.Status.RESOLVED).count()
        archived_count = enquiry_qs.filter(status=Contact.Status.ARCHIVED).count()

        # Enquiry date trend
        trend_qs = (
            enquiry_qs.annotate(date=TruncDate("created_at"))
            .values("date")
            .annotate(count=Count("id"))
            .order_by("date")
        )
        enquiry_timeline = [{"date": str(item["date"]), "count": item["count"]} for item in trend_qs if item["date"]]

        # Reviews breakdown
        total_reviews = review_qs.count()
        approved_reviews = review_qs.filter(approved=True).count()
        pending_reviews = review_qs.filter(approved=False).count()

        avg_rating_agg = review_qs.filter(approved=True).aggregate(avg=Avg("rating"))
        average_rating = round(float(avg_rating_agg["avg"] or 0), 1)

        # Star distribution (1 to 5 stars)
        rating_distribution = {
            "5_stars": review_qs.filter(rating=5).count(),
            "4_stars": review_qs.filter(rating=4).count(),
            "3_stars": review_qs.filter(rating=3).count(),
            "2_stars": review_qs.filter(rating=2).count(),
            "1_stars": review_qs.filter(rating=1).count(),
        }

        enquiry_status = request.query_params.get("enquiry_status", "all").strip().lower()
        filtered_enquiries = enquiry_qs
        if enquiry_status in (
            Contact.Status.NEW,
            Contact.Status.IN_PROGRESS,
            Contact.Status.RESOLVED,
            Contact.Status.ARCHIVED,
        ):
            filtered_enquiries = filtered_enquiries.filter(status=enquiry_status)

        enquiries_list = [
            {
                "id": item.id,
                "full_name": item.full_name,
                "email": item.email,
                "phone": item.phone,
                "message": item.message,
                "status": item.status,
                "created_at": item.created_at.isoformat() if item.created_at else None,
            }
            for item in filtered_enquiries.order_by("-created_at")[:200]
        ]

        review_status = request.query_params.get("review_status", "all").strip().lower()
        filtered_reviews = review_qs
        if review_status == "approved":
            filtered_reviews = filtered_reviews.filter(approved=True)
        elif review_status == "pending":
            filtered_reviews = filtered_reviews.filter(approved=False)

        reviews_list = [
            {
                "id": rev.id,
                "name": rev.name,
                "rating": rev.rating,
                "message": rev.message,
                "approved": rev.approved,
                "created_at": rev.created_at.isoformat() if rev.created_at else None,
            }
            for rev in filtered_reviews.order_by("-created_at")[:200]
        ]

        return Response({
            "enquiries": {
                "total": total_enquiries,
                "new": new_count,
                "in_progress": in_progress_count,
                "resolved": resolved_count,
                "archived": archived_count,
                "timeline": enquiry_timeline,
                "records": enquiries_list,
            },
            "reviews": {
                "total": total_reviews,
                "approved": approved_reviews,
                "pending": pending_reviews,
                "average_rating": average_rating,
                "rating_distribution": rating_distribution,
                "records": reviews_list,
            },
        })


# =============================================================================
# 6. Tabular Report Export API (CSV & PDF)
# =============================================================================

def _sanitize_csv_cell(value) -> str:
    """Prevent CSV formula injection in spreadsheet clients."""
    s = "" if value is None else str(value)
    if s and s[0] in ("=", "@", "\t", "\r"):
        return "'" + s
    return s


class AdminReportsExportAPIView(APIView):
    """
    Exports admin reports in CSV or PDF format:
    type: students | courses | enrollments | enquiries | reviews | learning
    format: csv | pdf
    Restricted strictly to academy administrators. Never exports passwords or tokens.
    """
    permission_classes = (IsAcademyAdmin,)

    VALID_TYPES = ("students", "courses", "enrollments", "enquiries", "reviews", "learning")
    VALID_FORMATS = ("csv", "pdf")

    def get(self, request):
        report_type = request.query_params.get("type", "").strip().lower()
        export_format = request.query_params.get("export_format", "csv").strip().lower()

        if report_type not in self.VALID_TYPES:
            return Response(
                {"detail": f"Invalid report type. Must be one of: {', '.join(self.VALID_TYPES)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if export_format not in self.VALID_FORMATS:
            return Response(
                {"detail": f"Invalid export format. Must be one of: {', '.join(self.VALID_FORMATS)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        start_dt, end_dt = parse_date_range(request)
        status_filter = request.query_params.get("status", "all").strip().lower()
        search = request.query_params.get("search", "").strip()

        title, headers, rows = self._build_dataset(
            report_type, start_dt, end_dt, status_filter, search
        )

        date_stamp = timezone.localdate().isoformat()
        filename = f"ewa_{report_type}_report_{date_stamp}.{export_format}"

        if export_format == "csv":
            buf = io.StringIO()
            buf.write("\ufeff")
            writer = csv.writer(buf)
            writer.writerow(headers)
            for row in rows:
                writer.writerow([_sanitize_csv_cell(cell) for cell in row])
            resp = HttpResponse(buf.getvalue(), content_type="text/csv; charset=utf-8")
            resp["Content-Disposition"] = f'attachment; filename="{filename}"'
            return resp

        start_str = request.query_params.get("start_date", "").strip() or "All Time"
        end_str = request.query_params.get("end_date", "").strip() or "Present"
        subtitle = (
            f"Generated: {timezone.localtime().strftime('%Y-%m-%d %H:%M')} | "
            f"Period: {start_str} to {end_str} | Status: {status_filter or 'all'} | Rows: {len(rows)}"
        )
        pdf_bytes = build_tabular_pdf(title, subtitle, headers, rows)
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{filename}"'
        return resp

    def _build_dataset(self, report_type, start_dt, end_dt, status_filter, search):
        if report_type == "students":
            qs = StudentProfile.objects.select_related("user").prefetch_related("enrollments__course")
            if start_dt:
                qs = qs.filter(user__date_joined__gte=start_dt)
            if end_dt:
                qs = qs.filter(user__date_joined__lte=end_dt)
            if status_filter == "active":
                qs = qs.filter(user__is_active=True)
            elif status_filter == "inactive":
                qs = qs.filter(user__is_active=False)
            if search:
                qs = qs.filter(
                    Q(full_name__icontains=search) | Q(email__icontains=search) | Q(phone__icontains=search)
                )
            headers = ["ID", "Full Name", "Email", "Phone", "Status", "Joined Date", "Approved Courses", "Pending Courses"]
            rows = []
            for s in qs.order_by("-user__date_joined"):
                enrs = list(s.enrollments.all())
                app_c = ", ".join(e.course.name for e in enrs if e.status == CourseEnrollment.Status.APPROVED) or "None"
                pen_c = ", ".join(e.course.name for e in enrs if e.status == CourseEnrollment.Status.PENDING) or "None"
                rows.append([
                    s.id,
                    s.full_name,
                    s.email,
                    s.phone or "-",
                    "Active" if s.user.is_active else "Inactive",
                    s.user.date_joined.strftime("%Y-%m-%d") if s.user.date_joined else "-",
                    app_c,
                    pen_c,
                ])
            return "Student Directory & Admission Report", headers, rows

        if report_type == "courses":
            enrollments = CourseEnrollment.objects.all()
            if start_dt:
                enrollments = enrollments.filter(enrolled_at__gte=start_dt)
            if end_dt:
                enrollments = enrollments.filter(enrolled_at__lte=end_dt)
            headers = ["ID", "Course Name", "Category", "Visibility", "Active", "Duration", "Fee (INR)", "Approved", "Pending", "Rejected", "Total"]
            rows = []
            for c in Course.objects.all().order_by("id"):
                ce = enrollments.filter(course=c)
                rows.append([
                    c.id,
                    c.name,
                    c.get_category_display() if hasattr(c, "get_category_display") else c.category,
                    "Public" if c.is_public else "Internal",
                    "Yes" if c.is_active else "No",
                    c.duration or "-",
                    f"{float(c.fee):.2f}" if c.fee is not None else "-",
                    ce.filter(status=CourseEnrollment.Status.APPROVED).count(),
                    ce.filter(status=CourseEnrollment.Status.PENDING).count(),
                    ce.filter(status=CourseEnrollment.Status.REJECTED).count(),
                    ce.count(),
                ])
            return "Course-Wise Enrollment & Catalog Report", headers, rows

        if report_type == "enrollments":
            qs = CourseEnrollment.objects.select_related("student", "course")
            if start_dt:
                qs = qs.filter(enrolled_at__gte=start_dt)
            if end_dt:
                qs = qs.filter(enrolled_at__lte=end_dt)
            if status_filter in (
                CourseEnrollment.Status.APPROVED,
                CourseEnrollment.Status.PENDING,
                CourseEnrollment.Status.REJECTED,
            ):
                qs = qs.filter(status=status_filter)
            headers = ["ID", "Student Name", "Student Email", "Course Name", "Status", "Enrolled Date"]
            rows = [
                [
                    e.id,
                    e.student.full_name,
                    e.student.email,
                    e.course.name,
                    e.status.title(),
                    e.enrolled_at.strftime("%Y-%m-%d %H:%M") if e.enrolled_at else "-",
                ]
                for e in qs.order_by("-enrolled_at")
            ]
            return "Student Course Enrollments Report", headers, rows

        if report_type == "enquiries":
            qs = Contact.objects.all()
            if start_dt:
                qs = qs.filter(created_at__gte=start_dt)
            if end_dt:
                qs = qs.filter(created_at__lte=end_dt)
            if status_filter in (
                Contact.Status.NEW,
                Contact.Status.IN_PROGRESS,
                Contact.Status.RESOLVED,
                Contact.Status.ARCHIVED,
            ):
                qs = qs.filter(status=status_filter)
            headers = ["ID", "Full Name", "Email", "Phone", "Message", "Status", "Submitted Date"]
            rows = [
                [
                    c.id,
                    c.full_name,
                    c.email,
                    c.phone or "-",
                    c.message,
                    c.status.replace("_", " ").title(),
                    c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "-",
                ]
                for c in qs.order_by("-created_at")
            ]
            return "Enquiries & Demo Requests Report", headers, rows

        if report_type == "reviews":
            qs = Review.objects.all()
            if start_dt:
                qs = qs.filter(created_at__gte=start_dt)
            if end_dt:
                qs = qs.filter(created_at__lte=end_dt)
            if status_filter == "approved":
                qs = qs.filter(approved=True)
            elif status_filter == "pending":
                qs = qs.filter(approved=False)
            headers = ["ID", "Reviewer Name", "Rating", "Approval Status", "Message", "Submitted Date"]
            rows = [
                [
                    r.id,
                    r.name,
                    f"{r.rating}/5",
                    "Approved" if r.approved else "Pending",
                    r.message,
                    r.created_at.strftime("%Y-%m-%d") if r.created_at else "-",
                ]
                for r in qs.order_by("-created_at")
            ]
            return "Student Reviews & Moderation Report", headers, rows

        # learning
        qs = StudentQuizAttempt.objects.select_related("student", "quiz")
        if start_dt:
            qs = qs.filter(submitted_at__gte=start_dt)
        if end_dt:
            qs = qs.filter(submitted_at__lte=end_dt)
        headers = ["Attempt ID", "Student Name", "Student Email", "Quiz Title", "Auto Score", "Max Auto Marks", "Eval Status", "Passed", "Submitted Date"]
        rows = [
            [
                a.id,
                a.student.full_name,
                a.student.email,
                a.quiz.title,
                f"{float(a.auto_graded_score):.1f}",
                f"{float(a.total_auto_marks):.1f}",
                "Evaluated" if a.is_fully_evaluated else "Pending",
                "Passed" if a.passed else "Failed",
                a.submitted_at.strftime("%Y-%m-%d %H:%M") if a.submitted_at else "-",
            ]
            for a in qs.order_by("-submitted_at")
        ]
        return "Learning Progress & Quiz Performance Report", headers, rows
