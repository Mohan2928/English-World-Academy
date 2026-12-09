import logging
import secrets
import string

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_protect
from rest_framework import serializers, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

logger = logging.getLogger("website")

from .audit import log_action
from .models import AuditLog, Contact, Course, CourseEnrollment, CourseMaterial, Gallery, LoginAttemptTracker, Review, StudentAccountSecurity, StudentProfile
from .notifications import (
    send_enrollment_status_email,
    send_safe_email,
    send_student_account_welcome_email,
    send_student_password_reset_notice,
)
from .permissions import IsAcademyAdmin, IsAcademySuperAdmin, IsAcademySuperOrAdmin, get_user_role, is_admin_portal_user
from .security_lockout import check_login_blocked, record_failed_login, record_successful_login

User = get_user_model()


class AdminLoginThrottle(AnonRateThrottle):
    scope = "admin_login"


class AdminLoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True, trim_whitespace=False)


class AdminUserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "is_staff", "is_superuser", "role")
        read_only_fields = fields

    def get_role(self, obj):
        return get_user_role(obj) or ("admin" if (obj.is_staff or obj.is_superuser) else None)


@method_decorator(csrf_protect, name="dispatch")
class AdminLoginAPIView(APIView):
    """
    Authenticate an administrator (staff or superuser/group-mapped admin roles).
    Rejects standard students with 403 Forbidden.
    """
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (AdminLoginThrottle,)

    def post(self, request):
        serializer = AdminLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["username"].strip()
        password = serializer.validated_data["password"]

        # 1. Check if admin identifier is currently blocked due to excessive failures
        is_blocked, remaining_sec = check_login_blocked(LoginAttemptTracker.SCOPE_ADMIN, identifier)
        if is_blocked:
            remaining_mins = max(1, (remaining_sec + 59) // 60)
            return Response(
                {
                    "detail": f"Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again in {remaining_mins} minutes."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # Authenticate with username first, then fallback to email lookup
        user = authenticate(request, username=identifier, password=password)
        if user is None and "@" in identifier:
            matching = User.objects.filter(email__iexact=identifier).first()
            if matching:
                user = authenticate(request, username=matching.username, password=password)

        if user is None:
            now_blocked, attempts, _ = record_failed_login(LoginAttemptTracker.SCOPE_ADMIN, identifier)
            if now_blocked:
                return Response(
                    {
                        "detail": "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {"detail": "Invalid administrator username or password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not is_admin_portal_user(user):
            now_blocked, attempts, _ = record_failed_login(LoginAttemptTracker.SCOPE_ADMIN, identifier)
            if now_blocked:
                return Response(
                    {
                        "detail": "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {"detail": "Access denied. Administrator privileges required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Successful login resets the failed-attempt counter
        record_successful_login(LoginAttemptTracker.SCOPE_ADMIN, identifier)
        if user.username and user.username.lower() != identifier.lower():
            record_successful_login(LoginAttemptTracker.SCOPE_ADMIN, user.username)
        login(request, user)
        log_action(actor=user, action=AuditLog.Action.ADMIN_LOGIN, target_type="user", target_id=user.id, summary="Admin portal login")
        return Response({
            "detail": "Admin authenticated successfully.",
            "admin": AdminUserSerializer(user).data,
        })


class AdminMeAPIView(APIView):
    """
    Return the authenticated administrator profile.
    Requires IsAcademyAdmin permission.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        return Response(AdminUserSerializer(request.user).data)


@method_decorator(csrf_protect, name="dispatch")
class AdminPasswordResetRequestAPIView(APIView):
    """
    Initiate administrator password recovery via email.
    Always returns a generic 200 OK to prevent account enumeration.
    Never sends reset emails for student accounts.
    """
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "admin_password_reset"

    def post(self, request):
        email = str(request.data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            return Response(
                {"detail": "Please enter a valid email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        generic_response = {
            "detail": "If an administrator account matches that email, password reset instructions have been sent."
        }

        candidates = User.objects.filter(email__iexact=email, is_active=True)
        admin_user = next((u for u in candidates if is_admin_portal_user(u)), None)
        if not admin_user:
            return Response(generic_response, status=status.HTTP_200_OK)

        uid = urlsafe_base64_encode(force_bytes(admin_user.pk))
        token = default_token_generator.make_token(admin_user)
        base_url = (getattr(settings, "FRONTEND_BASE_URL", "") or request.build_absolute_uri("/")).rstrip("/")
        reset_url = f"{base_url}/admin-portal/reset-password?uid={uid}&token={token}"

        sent = send_safe_email(
            subject="English World Academy – Administrator Password Reset",
            message=(
                "A password reset was requested for your English World Academy administrator account.\n\n"
                f"Use the single-use link below (valid for 30 minutes) to set a new password:\n{reset_url}\n\n"
                "If you did not request this reset, you can safely ignore this message."
            ),
            recipient_list=[admin_user.email],
            context_label=f"admin_password_reset:user_id={admin_user.pk}",
        )
        if not sent:
            return Response(generic_response, status=status.HTTP_200_OK)

        log_action(
            actor=admin_user,
            action="admin_password_reset_requested",
            target_type="user",
            target_id=admin_user.pk,
            summary="Administrator password reset email requested",
        )
        return Response(generic_response, status=status.HTTP_200_OK)


@method_decorator(csrf_protect, name="dispatch")
class AdminPasswordResetConfirmAPIView(APIView):
    """
    Complete administrator password recovery with a valid single-use token.
    Invalidates existing sessions upon password change.
    """
    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "admin_password_reset"

    def post(self, request):
        uid = str(request.data.get("uid") or "").strip()
        token = str(request.data.get("token") or "").strip()
        new_password = request.data.get("new_password") or ""
        confirm_password = request.data.get("confirm_password") or ""

        if not uid or not token:
            return Response(
                {"detail": "Invalid or incomplete password reset link."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not new_password or not confirm_password:
            return Response(
                {"detail": "New password and confirmation are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if new_password != confirm_password:
            return Response(
                {"detail": "The new passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id, is_active=True)
        except Exception:
            user = None

        if not user or not is_admin_portal_user(user) or not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "This password reset link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except ValidationError as exc:
            return Response({"detail": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save(update_fields=["password"])

        record_successful_login(LoginAttemptTracker.SCOPE_ADMIN, user.username)
        if user.email:
            record_successful_login(LoginAttemptTracker.SCOPE_ADMIN, user.email)

        log_action(
            actor=user,
            action="admin_password_reset_completed",
            target_type="user",
            target_id=user.pk,
            summary="Administrator password reset completed",
        )
        return Response({"detail": "Administrator password has been reset. You may now sign in."}, status=status.HTTP_200_OK)


class AdminLogoutAPIView(APIView):
    """
    Sign out the authenticated administrator.
    Requires IsAcademyAdmin permission.
    """
    permission_classes = (IsAcademyAdmin,)

    def post(self, request):
        logout(request)
        return Response({"detail": "Admin logged out successfully."})


class AdminStatsAPIView(APIView):
    """
    Return database-backed aggregated statistics and recent records.
    Strictly restricted to staff and superusers.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        stats = {
            "total_students": StudentProfile.objects.count(),
            "total_courses": Course.objects.count(),
            "active_courses": Course.objects.filter(is_active=True).count(),
            "total_enrollments": CourseEnrollment.objects.count(),
            "pending_enrollments": CourseEnrollment.objects.filter(
                status=CourseEnrollment.Status.PENDING
            ).count(),
            "approved_enrollments": CourseEnrollment.objects.filter(
                status=CourseEnrollment.Status.APPROVED
            ).count(),
            "total_enquiries": Contact.objects.count(),
            "demo_enquiries": Contact.objects.filter(message__icontains="[free demo").count(),
            "general_enquiries": Contact.objects.exclude(message__icontains="[free demo").count(),
            "pending_enquiries": Contact.objects.filter(status__in=[Contact.Status.NEW, Contact.Status.IN_PROGRESS]).count(),
            "pending_reviews": Review.objects.filter(approved=False).count(),
            "total_gallery_images": Gallery.objects.count(),
        }

        recent_enrollments = list(
            CourseEnrollment.objects.select_related("student", "course")
            .order_by("-enrolled_at")[:5]
            .values("id", "student__full_name", "student__email", "course__name", "status", "enrolled_at")
        )

        recent_enquiries = list(
            Contact.objects.order_by("-created_at")[:5]
            .values("id", "full_name", "email", "phone", "message", "status", "created_at")
        )

        return Response({
            "stats": stats,
            "recent_enrollments": recent_enrollments,
            "recent_enquiries": recent_enquiries,
        })


class AuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source="actor.username", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = ("id", "action", "target_type", "target_id", "summary", "metadata", "created_at", "actor", "actor_username")
        read_only_fields = fields


class AdminAuditLogListAPIView(APIView):
    """Restricted audit log access (SUPER ADMIN only)."""
    permission_classes = (IsAcademySuperAdmin,)

    def get(self, request):
        qs = AuditLog.objects.select_related("actor").order_by("-created_at")[:200]
        return Response(AuditLogSerializer(qs, many=True).data)


class AdminStudentCreateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=150)
    phone = serializers.CharField(max_length=15)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(Q(username__iexact=email) | Q(email__iexact=email)).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        if StudentProfile.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email address already exists.")
        return email


def _generate_temporary_password(length=14):
    alphabet = string.ascii_letters + string.digits
    # Ensure complexity
    while True:
        pwd = "".join(secrets.choice(alphabet) for _ in range(length))
        if (any(c.islower() for c in pwd) and any(c.isupper() for c in pwd) and any(c.isdigit() for c in pwd)):
            return pwd


class AdminStudentPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


class AdminEnrollmentPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


@method_decorator(csrf_protect, name="dispatch")
class AdminCourseListAPIView(APIView):
    """Authorized admin access to courses including fee (Course.fee preserved).
    Supports GET (listing with search & filters) and POST (creation with multipart upload)."""
    permission_classes = (IsAcademySuperOrAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request):
        from .serializers import AdminCourseSerializer
        qs = Course.objects.all().order_by("name")
        search = request.query_params.get("search", "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search))
        category = request.query_params.get("category", "").strip()
        if category:
            qs = qs.filter(category=category)
        is_active = request.query_params.get("is_active")
        if is_active is not None and is_active.strip() != "":
            if is_active.lower() in ("true", "1"):
                qs = qs.filter(is_active=True)
            elif is_active.lower() in ("false", "0"):
                qs = qs.filter(is_active=False)
        return Response(AdminCourseSerializer(qs, many=True, context={"request": request}).data)

    def post(self, request):
        from .serializers import AdminCourseSerializer, AdminCourseWriteSerializer
        serializer = AdminCourseWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        course = serializer.save()
        log_action(
            actor=request.user,
            action=AuditLog.Action.COURSE_CREATED,
            target_type="course",
            target_id=str(course.id),
            summary=f"Course '{course.name}' created by admin",
            metadata={
                "fee": str(course.fee) if course.fee is not None else None,
                "category": course.category,
                "duration": course.duration,
            },
        )
        return Response(
            AdminCourseSerializer(course, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_protect, name="dispatch")
class AdminCourseDetailAPIView(APIView):
    """Authorized admin access to course detail, updates, and safe deactivation/deletion."""
    permission_classes = (IsAcademySuperOrAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_object(self, pk):
        return get_object_or_404(Course, pk=pk)

    def get(self, request, pk):
        from .serializers import AdminCourseSerializer
        course = self.get_object(pk)
        return Response(AdminCourseSerializer(course, context={"request": request}).data)

    def put(self, request, pk):
        return self._update(request, pk, partial=False)

    def patch(self, request, pk):
        return self._update(request, pk, partial=True)

    def _update(self, request, pk, partial=False):
        from .serializers import AdminCourseSerializer, AdminCourseWriteSerializer
        course = self.get_object(pk)
        prev_active = course.is_active
        serializer = AdminCourseWriteSerializer(course, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        course = serializer.save()

        # Track status change specifically
        if "is_active" in serializer.validated_data and serializer.validated_data["is_active"] != prev_active:
            action = (
                AuditLog.Action.COURSE_ACTIVATED
                if course.is_active
                else AuditLog.Action.COURSE_DEACTIVATED
            )
            log_action(
                actor=request.user,
                action=action,
                target_type="course",
                target_id=str(course.id),
                summary=f"Course '{course.name}' {'activated' if course.is_active else 'deactivated'} by admin",
                metadata={"is_active": course.is_active},
            )
        else:
            log_action(
                actor=request.user,
                action=AuditLog.Action.COURSE_UPDATED,
                target_type="course",
                target_id=str(course.id),
                summary=f"Course '{course.name}' updated by admin",
                metadata={"updated_fields": list(serializer.validated_data.keys())},
            )

        return Response(
            AdminCourseSerializer(course, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        course = self.get_object(pk)
        course_name = course.name
        course_id = course.id
        has_enrollments = course.enrollments.exists()
        if has_enrollments:
            # Soft deactivation preserves student enrollment integrity
            if course.is_active:
                course.is_active = False
                course.save(update_fields=["is_active"])
                log_action(
                    actor=request.user,
                    action=AuditLog.Action.COURSE_DEACTIVATED,
                    target_type="course",
                    target_id=str(course_id),
                    summary=f"Course '{course_name}' deactivated (has {course.enrollments.count()} active/past enrollments)",
                    metadata={"enrolled_count": course.enrollments.count()},
                )
            return Response(
                {
                    "detail": "Course has existing student enrollments and cannot be permanently deleted. It has been deactivated to preserve records.",
                    "action": "deactivated",
                    "id": course_id,
                    "is_active": False,
                },
                status=status.HTTP_200_OK,
            )

        course.delete()
        log_action(
            actor=request.user,
            action=AuditLog.Action.COURSE_DELETED,
            target_type="course",
            target_id=str(course_id),
            summary=f"Course '{course_name}' permanently deleted (zero enrollments)",
        )
        return Response(
            {
                "detail": f"Course '{course_name}' deleted successfully.",
                "action": "deleted",
                "id": course_id,
            },
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_protect, name="dispatch")
class AdminCourseMaterialListCreateAPIView(APIView):
    """Admin endpoint for listing and uploading materials for a course.
    Supports PDF, ZIP, MP4, WebM, and YouTube URLs."""
    permission_classes = (IsAcademySuperOrAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request, course_id=None):
        from .serializers import AdminCourseMaterialSerializer
        target_course_id = course_id or request.query_params.get("course")
        if not target_course_id:
            return Response(
                {"detail": "Course ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        course = get_object_or_404(Course, pk=target_course_id)
        materials = CourseMaterial.objects.filter(course=course).order_by("-created_at")
        mtype = request.query_params.get("type", "").strip()
        if mtype:
            materials = materials.filter(material_type=mtype)
        return Response(AdminCourseMaterialSerializer(materials, many=True, context={"request": request}).data)

    def post(self, request, course_id=None):
        from .serializers import AdminCourseMaterialSerializer, AdminCourseMaterialWriteSerializer
        target_course_id = course_id or request.data.get("course")
        if not target_course_id:
            return Response(
                {"detail": "Course ID is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        course = get_object_or_404(Course, pk=target_course_id)

        data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
        data["course"] = course.id

        serializer = AdminCourseMaterialWriteSerializer(data=data)
        serializer.is_valid(raise_exception=True)
        material = serializer.save()

        log_action(
            actor=request.user,
            action=AuditLog.Action.MATERIAL_UPLOADED,
            target_type="course_material",
            target_id=str(material.id),
            summary=f"Material '{material.title}' ({material.material_type}) added to course '{course.name}'",
            metadata={
                "course_id": course.id,
                "material_type": material.material_type,
                "file_name": material.file.name if material.file else None,
                "file_size": material.file_size,
                "youtube_url": material.youtube_url,
            },
        )
        return Response(
            AdminCourseMaterialSerializer(material, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_protect, name="dispatch")
class AdminCourseMaterialDetailAPIView(APIView):
    """Admin endpoint for viewing, editing, replacing, or deleting course materials."""
    permission_classes = (IsAcademySuperOrAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_object(self, pk):
        return get_object_or_404(CourseMaterial, pk=pk)

    def get(self, request, pk):
        from .serializers import AdminCourseMaterialSerializer
        material = self.get_object(pk)
        return Response(AdminCourseMaterialSerializer(material, context={"request": request}).data)

    def put(self, request, pk):
        return self._update(request, pk, partial=False)

    def patch(self, request, pk):
        return self._update(request, pk, partial=True)

    def _update(self, request, pk, partial=False):
        from .serializers import AdminCourseMaterialSerializer, AdminCourseMaterialWriteSerializer
        material = self.get_object(pk)
        serializer = AdminCourseMaterialWriteSerializer(material, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        material = serializer.save()

        log_action(
            actor=request.user,
            action=AuditLog.Action.MATERIAL_UPDATED,
            target_type="course_material",
            target_id=str(material.id),
            summary=f"Material '{material.title}' updated by admin",
            metadata={"course_id": material.course_id, "updated_fields": list(serializer.validated_data.keys())},
        )
        return Response(
            AdminCourseMaterialSerializer(material, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        material = self.get_object(pk)
        title = material.title
        mat_id = material.id
        course_id = material.course_id

        # Delete physical file from storage if present
        if material.file:
            try:
                material.file.delete(save=False)
            except Exception:
                pass

        material.delete()
        log_action(
            actor=request.user,
            action=AuditLog.Action.MATERIAL_DELETED,
            target_type="course_material",
            target_id=str(mat_id),
            summary=f"Material '{title}' deleted from course id {course_id}",
            metadata={"course_id": course_id, "material_id": mat_id},
        )
        return Response(
            {"detail": f"Material '{title}' deleted successfully.", "id": mat_id},
            status=status.HTTP_200_OK,
        )


class AdminStudentListSerializer(serializers.ModelSerializer):
    registration_date = serializers.DateTimeField(source="user.date_joined", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)

    class Meta:
        model = StudentProfile
        fields = ("id", "full_name", "email", "phone", "registration_date", "is_active")


class AdminStudentEnrollmentSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source="course.id", read_only=True)
    course_name = serializers.CharField(source="course.name", read_only=True)
    course_category = serializers.CharField(source="course.get_category_display", read_only=True)

    class Meta:
        model = CourseEnrollment
        fields = (
            "id",
            "course_id",
            "course_name",
            "course_category",
            "enrolled_at",
            "status",
            "admin_remarks",
        )


class AdminStudentDetailSerializer(serializers.ModelSerializer):
    registration_date = serializers.DateTimeField(source="user.date_joined", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    enrollments = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = (
            "id",
            "full_name",
            "email",
            "phone",
            "registration_date",
            "is_active",
            "enrollments",
        )

    def get_enrollments(self, obj):
        qs = obj.enrollments.select_related("course").order_by("-enrolled_at")
        return AdminStudentEnrollmentSerializer(qs, many=True).data


class AdminStudentListAPIView(APIView):
    """List/search students (Module 3, preserved). Provision students (SUPER ADMIN/ADMIN only)."""
    permission_classes = (IsAcademyAdmin,)

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAcademySuperOrAdmin()]
        return [IsAcademyAdmin()]

    def get(self, request):
        queryset = StudentProfile.objects.select_related("user").order_by("-user__date_joined", "-id")

        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
            )

        is_active = request.query_params.get("is_active")
        if is_active is not None:
            val = is_active.strip().lower()
            if val in ("true", "1", "yes"):
                queryset = queryset.filter(user__is_active=True)
            elif val in ("false", "0", "no"):
                queryset = queryset.filter(user__is_active=False)

        paginator = AdminStudentPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = AdminStudentListSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @transaction.atomic
    def post(self, request):
        """Authorized admin provisioning only. Returns a one-time temporary password in this response; never stored or logged."""
        serializer = AdminStudentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        full_name = serializer.validated_data["full_name"].strip()
        phone = serializer.validated_data["phone"].strip()

        temp_password = _generate_temporary_password()
        user = User.objects.create_user(
            username=email,
            email=email,
            first_name=full_name,
            password=temp_password,
            is_active=True,
        )
        profile = StudentProfile.objects.create(
            user=user,
            full_name=full_name,
            email=email,
            phone=phone,
        )
        StudentAccountSecurity.objects.create(student=profile, must_change_password=True)
        transaction.on_commit(lambda: send_student_account_welcome_email(profile))
        log_action(
            actor=request.user,
            action=AuditLog.Action.STUDENT_CREATED,
            target_type="student_profile",
            target_id=profile.id,
            summary="Student account provisioned by admin",
            metadata={"user_id": user.id, "must_change_password": True},
        )
        return Response(
            {
                "detail": "Student account created successfully. Share the temporary password securely and require first-login password change.",
                "student": AdminStudentListSerializer(profile).data,
                "temporary_password": temp_password,
                "must_change_password": True,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminStudentStatusUpdateSerializer(serializers.Serializer):
    is_active = serializers.BooleanField(required=True)


@method_decorator(csrf_protect, name="dispatch")
class AdminStudentDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        return get_object_or_404(StudentProfile.objects.select_related("user"), pk=pk)

    def get(self, request, pk):
        student = self.get_object(pk)
        serializer = AdminStudentDetailSerializer(student)
        return Response(serializer.data)

    def patch(self, request, pk):
        """Activate or deactivate a student account."""
        student = self.get_object(pk)
        user = student.user
        serializer = AdminStudentStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_active = serializer.validated_data["is_active"]
        if not new_active and user == request.user:
            return Response(
                {"detail": "You cannot deactivate your own account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not new_active and user.is_superuser:
            return Response(
                {"detail": "Superuser accounts cannot be deactivated via student management."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.is_active != new_active:
            user.is_active = new_active
            user.save(update_fields=["is_active"])
            action = AuditLog.Action.STUDENT_DEACTIVATED if not new_active else AuditLog.Action.STUDENT_UPDATED
            log_action(
                actor=request.user,
                action=action,
                target_type="student_profile",
                target_id=student.id,
                summary=f"Student account {'deactivated' if not new_active else 'activated'} by admin",
                metadata={"user_id": user.id, "is_active": user.is_active},
            )
        return Response(
            {
                "detail": f"Student account {'activated' if user.is_active else 'deactivated'} successfully.",
                "id": student.id,
                "is_active": user.is_active,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, pk):
        """Safely deactivate student by setting linked user.is_active=False.
        Preserves StudentProfile and all related enrollment records. No hard delete."""
        student = self.get_object(pk)
        user = student.user
        if user == request.user:
            return Response(
                {"detail": "You cannot deactivate your own account."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if user.is_superuser:
            return Response(
                {"detail": "Superuser accounts cannot be deactivated via student management."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if user.is_active:
            user.is_active = False
            user.save(update_fields=["is_active"])
            log_action(
                actor=request.user,
                action=AuditLog.Action.STUDENT_DEACTIVATED,
                target_type="student_profile",
                target_id=student.id,
                summary="Student account deactivated by admin",
                metadata={"user_id": user.id},
            )
        return Response(
            {"detail": "Student account deactivated successfully.", "id": student.id, "is_active": user.is_active},
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_protect, name="dispatch")
class AdminStudentPasswordResetAPIView(APIView):
    """Admin-only student password reset.
    Generates a one-time temporary password, enforces must_change_password=True,
    invalidates existing student sessions, and never stores or logs the password."""
    permission_classes = (IsAcademyAdmin,)

    @transaction.atomic
    def post(self, request, pk):
        student = get_object_or_404(StudentProfile.objects.select_related("user"), pk=pk)
        user = student.user

        if user.is_superuser or is_admin_portal_user(user):
            return Response(
                {"detail": "Administrator accounts cannot be reset through student password management."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        temp_password = _generate_temporary_password()
        user.set_password(temp_password)
        user.save(update_fields=["password"])

        sec, _ = StudentAccountSecurity.objects.get_or_create(student=student)
        sec.must_change_password = True
        sec.save(update_fields=["must_change_password"])
        transaction.on_commit(lambda: send_student_password_reset_notice(student))

        record_successful_login(LoginAttemptTracker.SCOPE_STUDENT, student.email)
        if user.username:
            record_successful_login(LoginAttemptTracker.SCOPE_STUDENT, user.username)

        log_action(
            actor=request.user,
            action="student_password_reset_by_admin",
            target_type="student_profile",
            target_id=student.id,
            summary="Student temporary password reset by administrator",
            metadata={"user_id": user.id, "must_change_password": True},
        )

        return Response(
            {
                "detail": "Temporary password generated. Share it securely with the student; they must change it on next login.",
                "temporary_password": temp_password,
                "must_change_password": True,
            },
            status=status.HTTP_200_OK,
        )


class AdminEnrollmentStudentSerializer(serializers.ModelSerializer):
    registration_date = serializers.DateTimeField(source="user.date_joined", read_only=True)

    class Meta:
        model = StudentProfile
        fields = ("id", "full_name", "email", "phone", "registration_date")


class AdminEnrollmentCourseSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Course
        fields = ("id", "name", "category", "category_label", "duration", "is_active")


class AdminEnrollmentSerializer(serializers.ModelSerializer):
    student = AdminEnrollmentStudentSerializer(read_only=True)
    course = AdminEnrollmentCourseSerializer(read_only=True)
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    student_email = serializers.CharField(source="student.email", read_only=True)
    course_name = serializers.CharField(source="course.name", read_only=True)

    class Meta:
        model = CourseEnrollment
        fields = (
            "id",
            "student",
            "course",
            "student_name",
            "student_email",
            "course_name",
            "enrolled_at",
            "status",
            "admin_remarks",
        )


class AdminEnrollmentCreateSerializer(serializers.Serializer):
    student = serializers.IntegerField(min_value=1, required=True)
    course = serializers.IntegerField(min_value=1, required=True)
    admin_remarks = serializers.CharField(required=False, allow_blank=True, max_length=1000, default="")


class AdminEnrollmentUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=CourseEnrollment.Status.choices, required=False)
    admin_remarks = serializers.CharField(required=False, allow_blank=True, max_length=1000)


@method_decorator(csrf_protect, name="dispatch")
class AdminEnrollmentListAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        queryset = CourseEnrollment.objects.select_related(
            "student", "student__user", "course"
        ).order_by("-enrolled_at", "-id")

        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(student__full_name__icontains=search)
                | Q(student__email__icontains=search)
                | Q(course__name__icontains=search)
            )

        status_filter = request.query_params.get("status", "").strip().lower()
        valid_statuses = {c for c, _ in CourseEnrollment.Status.choices}
        if status_filter:
            if status_filter in valid_statuses:
                queryset = queryset.filter(status=status_filter)
            else:
                queryset = queryset.none()

        course_filter = request.query_params.get("course")
        if course_filter is not None and course_filter.strip() != "":
            try:
                course_id = int(course_filter.strip())
                if course_id <= 0:
                    raise ValueError
                queryset = queryset.filter(course_id=course_id)
            except (ValueError, TypeError):
                return Response(
                    {"detail": "Invalid course ID. It must be a positive integer."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        paginator = AdminEnrollmentPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = AdminEnrollmentSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @transaction.atomic
    def post(self, request):
        """Assign an active course to an existing student with pending status."""
        serializer = AdminEnrollmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        student_id = serializer.validated_data["student"]
        course_id = serializer.validated_data["course"]
        admin_remarks = serializer.validated_data.get("admin_remarks", "").strip()

        student = StudentProfile.objects.select_related("user").filter(pk=student_id).first()
        if not student:
            return Response(
                {"detail": "Selected student was not found.", "student": ["Selected student was not found."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        course = Course.objects.filter(pk=course_id).first()
        if not course:
            return Response(
                {"detail": "Selected course was not found.", "course": ["Selected course was not found."]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not course.is_active:
            return Response(
                {"detail": "Cannot assign an inactive course.", "course": ["Cannot assign an inactive course."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if CourseEnrollment.objects.filter(student=student, course=course).exists():
            return Response(
                {"detail": "This student is already enrolled in or assigned to this course."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            enrollment = CourseEnrollment.objects.create(
                student=student,
                course=course,
                status=CourseEnrollment.Status.PENDING,
                admin_remarks=admin_remarks,
            )
        except IntegrityError:
            return Response(
                {"detail": "This student is already enrolled in or assigned to this course."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        log_action(
            actor=request.user,
            action=AuditLog.Action.ENROLLMENT_UPDATED,
            target_type="course_enrollment",
            target_id=enrollment.id,
            summary=f"Course '{course.name}' assigned to student '{student.full_name}' (pending approval)",
            metadata={
                "student_id": student.id,
                "course_id": course.id,
                "status": enrollment.status,
            },
        )
        return Response(AdminEnrollmentSerializer(enrollment).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminEnrollmentDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        return get_object_or_404(
            CourseEnrollment.objects.select_related("student", "student__user", "course"),
            pk=pk,
        )

    def get(self, request, pk):
        enrollment = self.get_object(pk)
        serializer = AdminEnrollmentSerializer(enrollment)
        return Response(serializer.data)

    @transaction.atomic
    def patch(self, request, pk):
        enrollment = self.get_object(pk)
        serializer = AdminEnrollmentUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        if "status" not in data and "admin_remarks" not in data:
            return Response(
                {"detail": "Provide status and/or admin_remarks to update."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = enrollment.status
        new_status = data.get("status")
        if new_status is not None:
            # allow setting same status or transitioning between pending/approved/rejected
            enrollment.status = new_status

        if "admin_remarks" in data:
            enrollment.admin_remarks = data["admin_remarks"]

        enrollment.save()

        if new_status == CourseEnrollment.Status.APPROVED and old_status != new_status:
            action = AuditLog.Action.ENROLLMENT_APPROVED
            transaction.on_commit(lambda: send_enrollment_status_email(enrollment))
        elif new_status == CourseEnrollment.Status.REJECTED and old_status != new_status:
            action = AuditLog.Action.ENROLLMENT_REJECTED
            transaction.on_commit(lambda: send_enrollment_status_email(enrollment))
        else:
            action = AuditLog.Action.ENROLLMENT_UPDATED
        log_action(
            actor=request.user,
            action=action,
            target_type="course_enrollment",
            target_id=enrollment.id,
            summary="Enrollment updated by admin",
            metadata={"from_status": old_status, "to_status": enrollment.status, "remarks_updated": "admin_remarks" in data},
        )
        return Response(AdminEnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)


class AdminEnquiryPagination(PageNumberPagination):
    page_size = 15
    page_size_query_param = "page_size"
    max_page_size = 100


class AdminContactListAPIView(APIView):
    """Authorized admin API to list, search, and filter contact and demo enquiries."""
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        from .serializers import AdminContactSerializer
        queryset = Contact.objects.all().order_by("-created_at")

        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(phone__icontains=search)
                | Q(message__icontains=search)
                | Q(admin_notes__icontains=search)
            )

        type_filter = request.query_params.get("type", "").strip().lower()
        if type_filter == "demo":
            queryset = queryset.filter(message__icontains="[free demo")
        elif type_filter == "general":
            queryset = queryset.exclude(message__icontains="[free demo")

        status_filter = request.query_params.get("status", "").strip().lower()
        if status_filter in Contact.Status.values:
            queryset = queryset.filter(status=status_filter)

        paginator = AdminEnquiryPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = AdminContactSerializer(page, many=True, context={"request": request})
        return paginator.get_paginated_response(serializer.data)


@method_decorator(csrf_protect, name="dispatch")
class AdminContactDetailAPIView(APIView):
    """Authorized admin API to view, update status/notes, and delete enquiries."""
    permission_classes = (IsAcademySuperOrAdmin,)

    def get_object(self, pk):
        return get_object_or_404(Contact, pk=pk)

    def get(self, request, pk):
        from .serializers import AdminContactSerializer
        enquiry = self.get_object(pk)
        return Response(AdminContactSerializer(enquiry, context={"request": request}).data)

    def patch(self, request, pk):
        from django.utils import timezone
        from .serializers import AdminContactSerializer, AdminContactUpdateSerializer
        enquiry = self.get_object(pk)
        old_status = enquiry.status
        old_notes = enquiry.admin_notes

        serializer = AdminContactUpdateSerializer(enquiry, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data.get("status", old_status)
        new_notes = serializer.validated_data.get("admin_notes", old_notes)

        # Handle resolved_at logic
        if new_status == Contact.Status.RESOLVED and old_status != Contact.Status.RESOLVED:
            enquiry.resolved_at = timezone.now()
        elif new_status != Contact.Status.RESOLVED and old_status == Contact.Status.RESOLVED:
            enquiry.resolved_at = None

        enquiry.status = new_status
        enquiry.admin_notes = new_notes
        enquiry.save()

        # Audit logging
        if new_status != old_status:
            log_action(
                actor=request.user,
                action=AuditLog.Action.ENQUIRY_STATUS_UPDATED,
                target_type="contact",
                target_id=str(enquiry.id),
                summary=f"Enquiry status changed from '{old_status}' to '{new_status}'",
                metadata={"old_status": old_status, "new_status": new_status},
            )

        if new_notes != old_notes:
            log_action(
                actor=request.user,
                action=AuditLog.Action.ENQUIRY_NOTES_UPDATED,
                target_type="contact",
                target_id=str(enquiry.id),
                summary=f"Enquiry admin notes updated for '{enquiry.full_name}'",
                metadata={"notes_length": len(new_notes)},
            )

        return Response(AdminContactSerializer(enquiry, context={"request": request}).data)

    def delete(self, request, pk):
        enquiry = self.get_object(pk)
        enquiry_id = str(enquiry.id)
        enquiry_name = enquiry.full_name
        enquiry.delete()

        log_action(
            actor=request.user,
            action=AuditLog.Action.ENQUIRY_DELETED,
            target_type="contact",
            target_id=enquiry_id,
            summary=f"Enquiry from '{enquiry_name}' deleted by admin",
            metadata={"enquiry_id": enquiry_id, "full_name": enquiry_name},
        )
        return Response({"detail": "Enquiry deleted successfully."}, status=status.HTTP_200_OK)


# =============================================================================
# Module 6: Review Moderation APIs
# =============================================================================

@method_decorator(csrf_protect, name="dispatch")
class AdminReviewListAPIView(APIView):
    """
    Authorized Admin API to list reviews with search and approval filtering.
    """
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        from .serializers import AdminReviewSerializer
        queryset = Review.objects.all().order_by("-created_at")

        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(Q(name__icontains=search) | Q(message__icontains=search))

        approved_param = request.query_params.get("approved", "").strip().lower()
        if approved_param in ("true", "1"):
            queryset = queryset.filter(approved=True)
        elif approved_param in ("false", "0"):
            queryset = queryset.filter(approved=False)

        serializer = AdminReviewSerializer(queryset, many=True)
        return Response(serializer.data)


@method_decorator(csrf_protect, name="dispatch")
class AdminReviewDetailAPIView(APIView):
    """
    Authorized Admin API to retrieve, update, approve/unapprove, and delete reviews.
    """
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        return get_object_or_404(Review, pk=pk)

    def get(self, request, pk):
        from .serializers import AdminReviewSerializer
        review = self.get_object(pk)
        return Response(AdminReviewSerializer(review).data)

    def patch(self, request, pk):
        from .serializers import AdminReviewSerializer
        review = self.get_object(pk)
        was_approved = review.approved

        serializer = AdminReviewSerializer(review, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated_review = serializer.save()

        # Audit logging
        if "approved" in serializer.validated_data and serializer.validated_data["approved"] != was_approved:
            new_status = serializer.validated_data["approved"]
            log_action(
                actor=request.user,
                action="review_approved" if new_status else "review_unapproved",
                target_type="review",
                target_id=str(review.id),
                summary=f"Review from '{review.name}' {'approved' if new_status else 'unapproved'} by admin",
                metadata={"review_id": review.id, "approved": new_status},
            )
        else:
            log_action(
                actor=request.user,
                action="review_updated",
                target_type="review",
                target_id=str(review.id),
                summary=f"Review from '{review.name}' updated by admin",
                metadata={"review_id": review.id},
            )

        return Response(AdminReviewSerializer(updated_review).data)

    def delete(self, request, pk):
        review = self.get_object(pk)
        review_id = str(review.id)
        reviewer_name = review.name
        review.delete()

        log_action(
            actor=request.user,
            action="review_deleted",
            target_type="review",
            target_id=review_id,
            summary=f"Review from '{reviewer_name}' deleted by admin",
            metadata={"review_id": review_id, "reviewer_name": reviewer_name},
        )
        return Response({"detail": "Review deleted successfully."}, status=status.HTTP_200_OK)


# =============================================================================
# Module 6: Gallery Management APIs
# =============================================================================

@method_decorator(csrf_protect, name="dispatch")
class AdminGalleryListCreateAPIView(APIView):
    """
    Authorized Admin API to list gallery images and upload new ones.
    Validates image file type and maximum size of 5 MB.
    """
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request):
        from .serializers import AdminGallerySerializer
        queryset = Gallery.objects.all().order_by("-uploaded_at")

        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(title__icontains=search)

        serializer = AdminGallerySerializer(queryset, many=True, context={"request": request})
        return Response(serializer.data)

    def post(self, request):
        from .serializers import AdminGallerySerializer
        serializer = AdminGallerySerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        gallery_item = serializer.save()

        log_action(
            actor=request.user,
            action="gallery_uploaded",
            target_type="gallery",
            target_id=str(gallery_item.id),
            summary=f"Gallery image '{gallery_item.title}' uploaded by admin",
            metadata={"gallery_id": gallery_item.id, "title": gallery_item.title},
        )
        return Response(
            AdminGallerySerializer(gallery_item, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


@method_decorator(csrf_protect, name="dispatch")
class AdminGalleryDetailAPIView(APIView):
    """
    Authorized Admin API to retrieve, edit title, and delete gallery images.
    """
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_object(self, pk):
        return get_object_or_404(Gallery, pk=pk)

    def get(self, request, pk):
        from .serializers import AdminGallerySerializer
        gallery = self.get_object(pk)
        return Response(AdminGallerySerializer(gallery, context={"request": request}).data)

    def patch(self, request, pk):
        from .serializers import AdminGallerySerializer
        gallery = self.get_object(pk)
        serializer = AdminGallerySerializer(gallery, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        updated_gallery = serializer.save()

        log_action(
            actor=request.user,
            action="gallery_updated",
            target_type="gallery",
            target_id=str(gallery.id),
            summary=f"Gallery image '{gallery.title}' updated by admin",
            metadata={"gallery_id": gallery.id, "title": updated_gallery.title},
        )
        return Response(AdminGallerySerializer(updated_gallery, context={"request": request}).data)

    def delete(self, request, pk):
        gallery = self.get_object(pk)
        gallery_id = str(gallery.id)
        gallery_title = gallery.title
        gallery.delete()

        log_action(
            actor=request.user,
            action="gallery_deleted",
            target_type="gallery",
            target_id=gallery_id,
            summary=f"Gallery image '{gallery_title}' deleted by admin",
            metadata={"gallery_id": gallery_id, "title": gallery_title},
        )
        return Response({"detail": "Gallery image deleted successfully."}, status=status.HTTP_200_OK)


# =============================================================================
# Module 8: Admin CMS APIs (Pages, Banners, FAQs, Announcements)
# =============================================================================

@method_decorator(csrf_protect, name="dispatch")
class AdminPageListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        from .models import Page
        from .serializers import PageSerializer
        pages = Page.objects.all().order_by("title")
        return Response(PageSerializer(pages, many=True).data)

    def post(self, request):
        from .models import Page
        from .serializers import PageSerializer
        serializer = PageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        page = serializer.save()
        log_action(
            actor=request.user,
            action="page_created",
            target_type="page",
            target_id=str(page.id),
            summary=f"Page '{page.title}' created by admin",
        )
        return Response(PageSerializer(page).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminPageDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        from .models import Page
        return get_object_or_404(Page, pk=pk)

    def get(self, request, pk):
        from .serializers import PageSerializer
        page = self.get_object(pk)
        return Response(PageSerializer(page).data)

    def patch(self, request, pk):
        from .serializers import PageSerializer
        page = self.get_object(pk)
        serializer = PageSerializer(page, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        log_action(
            actor=request.user,
            action="page_updated",
            target_type="page",
            target_id=str(page.id),
            summary=f"Page '{updated.title}' updated by admin",
        )
        return Response(PageSerializer(updated).data)

    def delete(self, request, pk):
        page = self.get_object(pk)
        title = page.title
        page_id = str(page.id)
        page.delete()
        log_action(
            actor=request.user,
            action="page_deleted",
            target_type="page",
            target_id=page_id,
            summary=f"Page '{title}' deleted by admin",
        )
        return Response({"detail": "Page deleted successfully."}, status=status.HTTP_200_OK)


@method_decorator(csrf_protect, name="dispatch")
class AdminBannerListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get(self, request):
        from .models import Banner
        from .serializers import BannerSerializer
        banners = Banner.objects.all().order_by("display_order", "-created_at")
        return Response(BannerSerializer(banners, many=True, context={"request": request}).data)

    def post(self, request):
        from .models import Banner
        from .serializers import BannerSerializer
        serializer = BannerSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        banner = serializer.save()
        log_action(
            actor=request.user,
            action="banner_created",
            target_type="banner",
            target_id=str(banner.id),
            summary=f"Banner '{banner.title}' uploaded by admin",
        )
        return Response(BannerSerializer(banner, context={"request": request}).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminBannerDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_object(self, pk):
        from .models import Banner
        return get_object_or_404(Banner, pk=pk)

    def get(self, request, pk):
        from .serializers import BannerSerializer
        banner = self.get_object(pk)
        return Response(BannerSerializer(banner, context={"request": request}).data)

    def patch(self, request, pk):
        from .serializers import BannerSerializer
        banner = self.get_object(pk)
        serializer = BannerSerializer(banner, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        log_action(
            actor=request.user,
            action="banner_updated",
            target_type="banner",
            target_id=str(banner.id),
            summary=f"Banner '{updated.title}' updated by admin",
        )
        return Response(BannerSerializer(updated, context={"request": request}).data)

    def delete(self, request, pk):
        banner = self.get_object(pk)
        title = banner.title
        banner_id = str(banner.id)
        banner.delete()
        log_action(
            actor=request.user,
            action="banner_deleted",
            target_type="banner",
            target_id=banner_id,
            summary=f"Banner '{title}' deleted by admin",
        )
        return Response({"detail": "Banner deleted successfully."}, status=status.HTTP_200_OK)


@method_decorator(csrf_protect, name="dispatch")
class AdminFAQListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        from .models import FAQ
        from .serializers import FAQSerializer
        faqs = FAQ.objects.all().order_by("display_order", "created_at")
        return Response(FAQSerializer(faqs, many=True).data)

    def post(self, request):
        from .models import FAQ
        from .serializers import FAQSerializer
        serializer = FAQSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        faq = serializer.save()
        log_action(
            actor=request.user,
            action="faq_created",
            target_type="faq",
            target_id=str(faq.id),
            summary=f"FAQ '{faq.question}' created by admin",
        )
        return Response(FAQSerializer(faq).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminFAQDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        from .models import FAQ
        return get_object_or_404(FAQ, pk=pk)

    def get(self, request, pk):
        from .serializers import FAQSerializer
        faq = self.get_object(pk)
        return Response(FAQSerializer(faq).data)

    def patch(self, request, pk):
        from .serializers import FAQSerializer
        faq = self.get_object(pk)
        serializer = FAQSerializer(faq, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        log_action(
            actor=request.user,
            action="faq_updated",
            target_type="faq",
            target_id=str(faq.id),
            summary=f"FAQ '{updated.question}' updated by admin",
        )
        return Response(FAQSerializer(updated).data)

    def delete(self, request, pk):
        faq = self.get_object(pk)
        question = faq.question
        faq_id = str(faq.id)
        faq.delete()
        log_action(
            actor=request.user,
            action="faq_deleted",
            target_type="faq",
            target_id=faq_id,
            summary=f"FAQ '{question}' deleted by admin",
        )
        return Response({"detail": "FAQ deleted successfully."}, status=status.HTTP_200_OK)


@method_decorator(csrf_protect, name="dispatch")
class AdminAnnouncementListCreateAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get(self, request):
        from .models import Announcement
        from .serializers import AnnouncementSerializer
        announcements = Announcement.objects.all().order_by("-published_date", "-created_at")
        return Response(AnnouncementSerializer(announcements, many=True).data)

    def post(self, request):
        from .models import Announcement
        from .serializers import AnnouncementSerializer
        serializer = AnnouncementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        announcement = serializer.save()
        log_action(
            actor=request.user,
            action="announcement_created",
            target_type="announcement",
            target_id=str(announcement.id),
            summary=f"Announcement '{announcement.title}' created by admin",
        )
        return Response(AnnouncementSerializer(announcement).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class AdminAnnouncementDetailAPIView(APIView):
    permission_classes = (IsAcademyAdmin,)

    def get_object(self, pk):
        from .models import Announcement
        return get_object_or_404(Announcement, pk=pk)

    def get(self, request, pk):
        from .serializers import AnnouncementSerializer
        announcement = self.get_object(pk)
        return Response(AnnouncementSerializer(announcement).data)

    def patch(self, request, pk):
        from .serializers import AnnouncementSerializer
        announcement = self.get_object(pk)
        serializer = AnnouncementSerializer(announcement, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        log_action(
            actor=request.user,
            action="announcement_updated",
            target_type="announcement",
            target_id=str(announcement.id),
            summary=f"Announcement '{updated.title}' updated by admin",
        )
        return Response(AnnouncementSerializer(updated).data)

    def delete(self, request, pk):
        announcement = self.get_object(pk)
        title = announcement.title
        announcement_id = str(announcement.id)
        announcement.delete()
        log_action(
            actor=request.user,
            action="announcement_deleted",
            target_type="announcement",
            target_id=announcement_id,
            summary=f"Announcement '{title}' deleted by admin",
        )
        return Response({"detail": "Announcement deleted successfully."}, status=status.HTTP_200_OK)

