from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, connection
from django.http import JsonResponse
import logging

logger = logging.getLogger(__name__)
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_protect
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
logger = logging.getLogger(__name__)

from .assistant_kb import answer_visitor_question
from .audit import log_action
from .models import AuditLog, Course, CourseEnrollment, CourseMaterial, Gallery, LoginAttemptTracker, Review, StudentAccountSecurity, StudentProfile
from .notifications import (
    send_admin_new_enquiry_notification,
    send_enquiry_confirmation_email,
)
from .permissions import (
    IsStudentPasswordCurrent,
    IsStudentTermsAgreed,
    get_user_role,
    is_admin_portal_user,
    student_must_agree_to_terms,
    student_must_change_password,
)
from .security_lockout import check_login_blocked, record_failed_login, record_successful_login
from .serializers import (
    ContactSerializer,
    CourseEnrollmentSerializer,
    CourseSerializer,
    EnrollmentCreateSerializer,
    GallerySerializer,
    ReviewSerializer,
    StudentCourseMaterialSerializer,
    StudentLoginSerializer,
    StudentProfileSerializer,
)



class ContactCreateThrottle(AnonRateThrottle):
    scope = "contact"


class ReviewCreateThrottle(AnonRateThrottle):
    scope = "review"


class StudentLoginThrottle(AnonRateThrottle):
    scope = "student_login"


@ensure_csrf_cookie
def csrf_cookie(request):
    """Set the CSRF cookie before the React app submits session-authenticated requests."""
    return JsonResponse({"detail": "CSRF cookie set", "csrfToken": get_token(request)})


class HealthCheckAPIView(APIView):
    """
    Lightweight unauthenticated health-check endpoint for uptime & load-balancer probes.
    Verifies Django and configured database connectivity without writes or sensitive output.
    """
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = ()

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            return Response({"status": "ok"}, status=status.HTTP_200_OK)
        except Exception:
            return Response(
                {"status": "unhealthy"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


@method_decorator(csrf_protect, name="dispatch")
class AcademyAssistantChatAPIView(APIView):
    """
    Optional, rate-limited, CSRF-protected public visitor assistant endpoint (Phase A).
    Disabled by default unless AI_ASSISTANT_ENABLED=True.
    Never accesses student/admin records, never exposes fees, and never logs user messages.
    """
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "assistant"

    MAX_MESSAGE_LENGTH = 500

    def post(self, request):
        if not getattr(settings, "AI_ASSISTANT_ENABLED", False):
            logger.warning(
                "Academy Assistant returned 503: AI_ASSISTANT_ENABLED=%s (settings value: %r)",
                getattr(settings, "AI_ASSISTANT_ENABLED", "NOT SET"),
                settings.AI_ASSISTANT_ENABLED if hasattr(settings, "AI_ASSISTANT_ENABLED") else "MISSING",
            )
            return Response(
                {
                    "enabled": False,
                    "detail": "The Academy Assistant is currently unavailable. Please visit /contact for assistance.",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        raw = request.data.get("message")
        if not isinstance(raw, str):
            return Response(
                {"detail": "Please provide a valid text message."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Strip ASCII control characters (except space) and normalize whitespace
        cleaned = "".join(ch for ch in raw if ord(ch) >= 32 and ord(ch) != 127).strip()
        if not cleaned:
            return Response(
                {"detail": "Message cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(cleaned) > self.MAX_MESSAGE_LENGTH:
            return Response(
                {"detail": f"Message must not exceed {self.MAX_MESSAGE_LENGTH} characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        result = answer_visitor_question(cleaned)
        return Response(
            {
                "enabled": True,
                "reply": result["reply"],
                "source": result["source"],
            },
            status=status.HTTP_200_OK,
        )


class AuthSessionStatusAPIView(APIView):
    """Lightweight read-only session status endpoint (AllowAny, zero PII).
    Allows frontend auth contexts to check session state on mount without
    triggering 403 console errors for unauthenticated visitors."""
    permission_classes = (AllowAny,)

    def get(self, request):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return Response({"authenticated": False, "role": None})

        role = get_user_role(user)
        if role == "student":
            must_change = student_must_change_password(user)
            must_agree = student_must_agree_to_terms(user)
            return Response({
                "authenticated": True,
                "role": "student",
                "must_change_password": must_change,
                "must_agree_to_terms": must_agree,
                "agreed_to_terms": not must_agree,
            })

        return Response({
            "authenticated": True,
            "role": role,
        })


class CourseListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = CourseSerializer
    queryset = Course.objects.filter(is_active=True, is_public=True).order_by("id")


class CourseDetailAPIView(generics.RetrieveAPIView):
    permission_classes = (AllowAny,)
    serializer_class = CourseSerializer
    queryset = Course.objects.filter(is_active=True, is_public=True)


@method_decorator(csrf_protect, name="dispatch")
class ContactCreateAPIView(generics.CreateAPIView):
    permission_classes = (AllowAny,)
    serializer_class = ContactSerializer
    throttle_classes = (ContactCreateThrottle,)

    def perform_create(self, serializer):
        # Basic honeypot: ignore bot submissions that fill hidden field
        honeypot = self.request.data.get("website", "")
        if honeypot:
            self._honeypot_triggered = True
            return
        self._honeypot_triggered = False
        contact = serializer.save()
        send_enquiry_confirmation_email(contact)
        send_admin_new_enquiry_notification(contact)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        if getattr(self, "_honeypot_triggered", False):
            return Response({"detail": "Thank you. Your message has been received."}, status=status.HTTP_201_CREATED)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)


class ReviewListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = ReviewSerializer
    queryset = Review.objects.filter(approved=True)


@method_decorator(csrf_protect, name="dispatch")
class ReviewCreateAPIView(generics.CreateAPIView):
    permission_classes = (AllowAny,)
    serializer_class = ReviewSerializer
    throttle_classes = (ReviewCreateThrottle,)

    def perform_create(self, serializer):
        honeypot = self.request.data.get("website", "")
        if honeypot:
            self._honeypot_triggered = True
            return
        self._honeypot_triggered = False
        serializer.save()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        if getattr(self, "_honeypot_triggered", False):
            return Response({"detail": "Thank you. Your review has been submitted."}, status=status.HTTP_201_CREATED)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)


class GalleryListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = GallerySerializer
    queryset = Gallery.objects.all()


# =============================================================================
# Module 8: Public CMS Endpoints
# =============================================================================

class PublicPageDetailAPIView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request, slug):
        from .models import Page
        from .serializers import PageSerializer
        from django.shortcuts import get_object_or_404
        page = get_object_or_404(Page, slug=slug, is_published=True)
        return Response(PageSerializer(page).data)


class PublicBannerListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    from .serializers import BannerSerializer
    serializer_class = BannerSerializer

    def get_queryset(self):
        from .models import Banner
        return Banner.objects.filter(is_published=True).order_by("display_order", "-created_at")


class PublicFAQListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    from .serializers import FAQSerializer
    serializer_class = FAQSerializer

    def get_queryset(self):
        from .models import FAQ
        return FAQ.objects.filter(is_published=True).order_by("display_order", "created_at")


class PublicAnnouncementListAPIView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    from .serializers import AnnouncementSerializer
    serializer_class = AnnouncementSerializer

    def get_queryset(self):
        from .models import Announcement
        return Announcement.objects.filter(is_published=True).order_by("-published_date", "-created_at")



@method_decorator(csrf_protect, name="dispatch")
class StudentRegistrationAPIView(APIView):
    """Public self-registration is disabled. Student accounts are admin-provisioned only."""
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def post(self, request, *args, **kwargs):
        return Response(
            {"detail": "Public student registration is disabled. Contact the academy administration."},
            status=status.HTTP_403_FORBIDDEN,
        )


@method_decorator(csrf_protect, name="dispatch")
class StudentLoginAPIView(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (StudentLoginThrottle,)

    def post(self, request):
        serializer = StudentLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        # 1. Check if identifier is currently blocked due to excessive failures (5 within 5 minutes)
        is_blocked, remaining_sec = check_login_blocked(LoginAttemptTracker.SCOPE_STUDENT, email)
        if is_blocked:
            remaining_mins = max(1, (remaining_sec + 59) // 60)
            return Response(
                {
                    "detail": f"Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again in {remaining_mins} minutes."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        user = authenticate(request, username=email, password=serializer.validated_data["password"])
        if user is None:
            now_blocked, attempts, _ = record_failed_login(LoginAttemptTracker.SCOPE_STUDENT, email)
            if now_blocked:
                return Response(
                    {
                        "detail": "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {"detail": "The email address or password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            student = user.student_profile
        except StudentProfile.DoesNotExist:
            now_blocked, attempts, _ = record_failed_login(LoginAttemptTracker.SCOPE_STUDENT, email)
            if now_blocked:
                return Response(
                    {
                        "detail": "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {"detail": "The email address or password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Successful login resets the failed-attempt counter
        record_successful_login(LoginAttemptTracker.SCOPE_STUDENT, email)
        login(request, user)
        must_change = False
        try:
            must_change = bool(student.security.must_change_password)
        except Exception:
            must_change = False
        agreed_terms = False
        try:
            agreed_terms = bool(student.security.agreed_to_terms)
        except Exception:
            agreed_terms = False
        return Response({
            "detail": "Signed in successfully.",
            "student": StudentProfileSerializer(student).data,
            "must_change_password": must_change,
            "must_agree_to_terms": not agreed_terms,
            "agreed_to_terms": agreed_terms,
        })


class StudentLogoutAPIView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        logout(request)
        return Response({"detail": "Signed out successfully."})


class StudentChangePasswordAPIView(APIView):
    """Authenticated student password change (required on first login when flagged)."""
    permission_classes = (IsAuthenticated,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "student_login"

    def post(self, request):
        current = request.data.get("current_password", "")
        new_password = request.data.get("new_password", "")
        confirm = request.data.get("confirm_password", "")
        if not new_password or not confirm:
            return Response({"detail": "New password and confirmation are required."}, status=status.HTTP_400_BAD_REQUEST)
        if new_password != confirm:
            return Response({"detail": "The new passwords do not match."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            student = request.user.student_profile
        except StudentProfile.DoesNotExist:
            return Response({"detail": "A student profile is required."}, status=status.HTTP_403_FORBIDDEN)

        # For first-login mandatory change, allow change when authenticated; still verify current if provided and required
        must_change = False
        try:
            must_change = bool(student.security.must_change_password)
        except Exception:
            must_change = False
        if current and not request.user.check_password(current):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if not must_change and not current:
            return Response({"detail": "Current password is required."}, status=status.HTTP_400_BAD_REQUEST)

        agree_terms = request.data.get("agree_terms")
        if must_change and not (agree_terms is True or str(agree_terms).lower() in ("true", "1")):
            return Response(
                {"detail": "You must read and agree to the Terms & Conditions and Privacy Policy to activate your account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(new_password, user=request.user)
        except ValidationError as e:
            return Response({"detail": " ".join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        request.user.set_password(new_password)
        request.user.save(update_fields=["password"])
        sec, _ = StudentAccountSecurity.objects.get_or_create(student=student)
        sec.must_change_password = False
        from django.utils import timezone
        now = timezone.now()
        sec.password_changed_at = now
        update_fields = ["must_change_password", "password_changed_at"]
        if agree_terms is True or str(agree_terms).lower() in ("true", "1"):
            sec.agreed_to_terms = True
            sec.agreed_to_terms_at = now
            update_fields.extend(["agreed_to_terms", "agreed_to_terms_at"])
        sec.save(update_fields=update_fields)
        from django.contrib.auth import update_session_auth_hash
        update_session_auth_hash(request, request.user)
        try:
            from .audit import log_action
            from .models import AuditLog
            log_action(actor=request.user, action=AuditLog.Action.STUDENT_PASSWORD_CHANGED, target_type="student_profile", target_id=student.id, summary="Student password changed and legal terms accepted" if (agree_terms is True or str(agree_terms).lower() in ("true", "1")) else "Student password changed")
        except Exception:
            pass
        return Response({"detail": "Password changed successfully.", "must_change_password": False, "agreed_to_terms": sec.agreed_to_terms})


class StudentPasswordStatusAPIView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        must_change = student_must_change_password(request.user)
        must_agree = student_must_agree_to_terms(request.user)
        return Response({
            "must_change_password": must_change,
            "must_agree_to_terms": must_agree,
            "agreed_to_terms": not must_agree,
        })


class StudentAcceptTermsAPIView(APIView):
    """Allows an authenticated student to record acceptance of Terms & Conditions and Privacy Policy."""
    permission_classes = (IsAuthenticated,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "student_login"

    def post(self, request):
        agree_terms = request.data.get("agree_terms")
        if not (agree_terms is True or str(agree_terms).lower() in ("true", "1")):
            return Response(
                {"detail": "You must agree to the Terms & Conditions and Privacy Policy."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            student = request.user.student_profile
        except StudentProfile.DoesNotExist:
            return Response({"detail": "A student profile is required."}, status=status.HTTP_403_FORBIDDEN)

        sec, _ = StudentAccountSecurity.objects.get_or_create(student=student)
        from django.utils import timezone
        now = timezone.now()
        sec.agreed_to_terms = True
        sec.agreed_to_terms_at = now
        sec.save(update_fields=["agreed_to_terms", "agreed_to_terms_at"])

        try:
            from .audit import log_action
            from .models import AuditLog
            log_action(
                actor=request.user,
                action=AuditLog.Action.STUDENT_PROFILE_UPDATED,
                target_type="student_profile",
                target_id=student.id,
                summary="Student accepted Terms & Conditions and Privacy Policy",
            )
        except Exception:
            pass

        return Response({
            "detail": "Terms & Conditions and Privacy Policy accepted successfully.",
            "agreed_to_terms": True,
            "agreed_to_terms_at": now.isoformat(),
        })


class CurrentStudentAPIView(generics.RetrieveUpdateAPIView):
    """Student profile: blocked until mandatory password change is completed."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent)
    serializer_class = StudentProfileSerializer
    http_method_names = ("get", "patch", "head", "options")

    def get_object(self):
        try:
            student = self.request.user.student_profile
        except StudentProfile.DoesNotExist:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("A student profile is required.")
        return student

    def retrieve(self, request, *args, **kwargs):
        student = self.get_object()
        data = self.get_serializer(student).data
        data["must_change_password"] = False
        try:
            sec = student.security
            data["agreed_to_terms"] = bool(sec.agreed_to_terms)
            data["agreed_to_terms_at"] = sec.agreed_to_terms_at.isoformat() if sec.agreed_to_terms_at else None
        except Exception:
            data["agreed_to_terms"] = False
            data["agreed_to_terms_at"] = None
        data["must_agree_to_terms"] = not data["agreed_to_terms"]
        return Response(data)

    def update(self, request, *args, **kwargs):
        if student_must_agree_to_terms(request.user):
            return Response(
                {"detail": "You must agree to the Terms & Conditions and Privacy Policy before updating your profile."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)


class StudentEnrollmentListAPIView(generics.ListAPIView):
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)
    serializer_class = CourseEnrollmentSerializer

    def get_queryset(self):
        try:
            student = self.request.user.student_profile
        except StudentProfile.DoesNotExist:
            return CourseEnrollment.objects.none()
        return CourseEnrollment.objects.filter(student=student).select_related("course")


class StudentEnrollmentCreateAPIView(APIView):
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def post(self, request, *args, **kwargs):
        try:
            student = request.user.student_profile
        except StudentProfile.DoesNotExist:
            return Response({"detail": "A student profile is required."}, status=status.HTTP_403_FORBIDDEN)

        data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
        if "course" not in data and "pk" in kwargs:
            data["course"] = kwargs["pk"]

        serializer = EnrollmentCreateSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        course = serializer.validated_data["course"]
        try:
            enrollment, created = CourseEnrollment.objects.get_or_create(
                student=student,
                course=course,
            )
        except IntegrityError:
            enrollment = CourseEnrollment.objects.get(student=student, course=course)
            created = False
        output = CourseEnrollmentSerializer(enrollment).data
        return Response(
            {"detail": "Enrollment request submitted." if created else "You already have an enrollment for this course.", "enrollment": output},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


import os
import re
from django.http import Http404, HttpResponse


def ranged_file_response(path, request, content_type, filename, as_attachment=False):
    """Serve a protected file with support for HTTP 206 Partial Content Range requests,
    essential for video seeking in MP4/WebM players and efficient downloads.
    Strictly verifies that path resides within settings.PROTECTED_MEDIA_ROOT to prevent path traversal."""
    from django.conf import settings
    normalized_path = os.path.abspath(path)
    protected_root = os.path.abspath(settings.PROTECTED_MEDIA_ROOT)

    # Ensure requested path is strictly located within PROTECTED_MEDIA_ROOT
    if not (normalized_path == protected_root or normalized_path.startswith(protected_root + os.sep)):
        raise Http404("Invalid file path.")

    if not os.path.exists(normalized_path):
        raise Http404("Requested material file was not found on the server.")

    file_size = os.path.getsize(normalized_path)
    range_header = request.META.get("HTTP_RANGE", "").strip()
    range_match = re.match(r"bytes=(\d+)-(\d*)", range_header)

    disposition = "attachment" if as_attachment else "inline"
    # Ensure safe ascii or quoted filename for header
    safe_filename = filename.replace('"', '\\"')
    disposition_header = f'{disposition}; filename="{safe_filename}"'

    if range_match:
        start = int(range_match.group(1))
        end = int(range_match.group(2)) if range_match.group(2) else file_size - 1

        if start >= file_size or end >= file_size or start > end:
            response = HttpResponse(status=416)
            response["Content-Range"] = f"bytes */{file_size}"
            return response

        length = end - start + 1
        with open(normalized_path, "rb") as f:
            f.seek(start)
            data = f.read(length)

        response = HttpResponse(data, status=206, content_type=content_type)
        response["Content-Range"] = f"bytes {start}-{end}/{file_size}"
        response["Content-Length"] = str(length)
    else:
        with open(normalized_path, "rb") as f:
            data = f.read()
        response = HttpResponse(data, status=200, content_type=content_type)
        response["Content-Length"] = str(file_size)

    response["Accept-Ranges"] = "bytes"
    response["Content-Disposition"] = disposition_header
    response["X-Content-Type-Options"] = "nosniff"
    return response


class StudentCourseMaterialListAPIView(APIView):
    """Enrolled student access to study materials for a specific course.
    Strictly verifies active, approved enrollment."""
    permission_classes = (IsAuthenticated, IsStudentPasswordCurrent, IsStudentTermsAgreed)

    def get(self, request, course_id):
        try:
            student = request.user.student_profile
        except StudentProfile.DoesNotExist:
            return Response(
                {"detail": "A student profile is required to access course materials."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Check approved enrollment for an active course
        is_approved = CourseEnrollment.objects.filter(
            student=student,
            course_id=course_id,
            course__is_active=True,
            status=CourseEnrollment.Status.APPROVED,
        ).exists()

        if not is_approved:
            return Response(
                {"detail": "Access denied. Active approved course enrollment is required to view study materials."},
                status=status.HTTP_403_FORBIDDEN,
            )

        materials = CourseMaterial.objects.filter(course_id=course_id).order_by("-created_at")
        serializer = StudentCourseMaterialSerializer(materials, many=True, context={"request": request})
        return Response(serializer.data)


class CourseMaterialDownloadAPIView(APIView):
    """Authorized file download and video streaming endpoint.
    Accessible to authorized administrators and students with approved course enrollments.
    Supports HTTP Range requests for video seeking."""
    permission_classes = (IsAuthenticated,)

    def get(self, request, pk):
        from django.shortcuts import get_object_or_404
        material = get_object_or_404(CourseMaterial, pk=pk)

        if not material.file:
            return Response(
                {"detail": "No downloadable file is attached to this material."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        has_access = False

        if is_admin_portal_user(user):
            has_access = True
        else:
            try:
                student = user.student_profile
                if student_must_change_password(user):
                    return Response(
                        {"detail": "Password change required before downloading materials."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                if student_must_agree_to_terms(user):
                    return Response(
                        {"detail": "You must agree to the Terms & Conditions and Privacy Policy before downloading materials."},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                has_access = CourseEnrollment.objects.filter(
                    student=student,
                    course=material.course,
                    course__is_active=True,
                    status=CourseEnrollment.Status.APPROVED,
                ).exists()
            except Exception:
                has_access = False

        if not has_access:
            return Response(
                {"detail": "Access denied. You do not have an approved enrollment in this course."},
                status=status.HTTP_403_FORBIDDEN,
            )

        file_path = material.file.path
        mime_type = material.mime_type or "application/octet-stream"
        filename = os.path.basename(material.file.name)

        force_download = request.query_params.get("download", "").lower() in ("1", "true")
        as_attachment = force_download or (material.material_type == CourseMaterial.MaterialType.ARCHIVE)

        return ranged_file_response(
            file_path,
            request,
            content_type=mime_type,
            filename=filename,
            as_attachment=as_attachment,
        )
