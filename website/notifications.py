"""
Centralized transactional email notifications for English World Academy.
Reuses Django's configured EMAIL_BACKEND and SMTP settings, never logs
passwords or reset tokens, and never lets email failures break core flows.
"""
import logging
import sys

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


def _portal_base_url() -> str:
    return (getattr(settings, "FRONTEND_BASE_URL", "") or "https://localhost:5173").rstrip("/")


def send_safe_email(
    *,
    subject: str,
    message: str,
    recipient_list: list[str],
    context_label: str,
) -> bool:
    """
    Send a transactional email safely.
    Returns True on delivery, False if skipped or failed (logged safely).
    """
    recipients = [r.strip() for r in (recipient_list or []) if r and "@" in r]
    if not recipients:
        return False

    backend = getattr(settings, "EMAIL_BACKEND", "")
    if (
        not settings.DEBUG
        and "test" not in sys.argv
        and backend == "django.core.mail.backends.smtp.EmailBackend"
        and not getattr(settings, "EMAIL_HOST", "").strip()
    ):
        logger.warning(
            "Email skipped (%s): EMAIL_HOST is not configured for production SMTP.",
            context_label,
        )
        return False

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@englishworldacademy.com"),
            recipient_list=recipients,
            fail_silently=False,
        )
        return True
    except Exception as exc:
        logger.warning(
            "Email delivery failed (%s): %s",
            context_label,
            type(exc).__name__,
        )
        return False


def send_enquiry_confirmation_email(contact) -> bool:
    """Send polite confirmation email to a visitor who submitted an enquiry."""
    subject = "English World Academy - We Received Your Enquiry"
    message = (
        f"Dear {contact.full_name},\n\n"
        "Thank you for contacting English World Academy.\n"
        "We have received your enquiry and our academic team will reach out to you shortly.\n\n"
        "Warm regards,\n"
        "English World Academy"
    )
    return send_safe_email(
        subject=subject,
        message=message,
        recipient_list=[contact.email],
        context_label=f"enquiry_confirmation:contact_id={contact.id}",
    )


def send_admin_new_enquiry_notification(contact) -> bool:
    """Notify the academy administrator about a new public enquiry."""
    configured = (getattr(settings, "ACADEMY_ADMIN_EMAIL", "") or "").strip()
    recipients = [configured] if configured else []

    if not recipients:
        User = get_user_model()
        recipients = list(
            User.objects.filter(is_active=True, is_staff=True)
            .exclude(email="")
            .values_list("email", flat=True)[:5]
        )

    if not recipients:
        return False

    subject = f"New Enquiry Received: {contact.full_name}"
    message = (
        "A new enquiry has been submitted on the English World Academy website.\n\n"
        f"Name: {contact.full_name}\n"
        f"Email: {contact.email}\n"
        f"Phone: {contact.phone or 'Not provided'}\n"
        f"Status: {contact.get_status_display()}\n\n"
        f"Review it in the Admin Portal: {_portal_base_url()}/admin-portal/enquiries\n"
    )
    return send_safe_email(
        subject=subject,
        message=message,
        recipient_list=recipients,
        context_label=f"admin_new_enquiry:contact_id={contact.id}",
    )


def send_enrollment_status_email(enrollment) -> bool:
    """
    Notify a student when their course enrollment is approved or rejected.
    Caller must invoke only on actual status transition to prevent duplicates.
    """
    if enrollment.status not in ("approved", "rejected"):
        return False

    student = enrollment.student
    course_name = enrollment.course.name

    if enrollment.status == "approved":
        subject = f"Enrollment Approved: {course_name}"
        message = (
            f"Dear {student.full_name},\n\n"
            f"Your enrollment in \"{course_name}\" has been approved.\n"
            f"You can now access your course materials, lessons, and assessments in the Student Portal:\n"
            f"{_portal_base_url()}/login\n\n"
            "Best regards,\n"
            "English World Academy"
        )
    else:
        subject = f"Enrollment Update: {course_name}"
        remarks_line = (
            f"\nRemarks: {enrollment.admin_remarks}\n"
            if (enrollment.admin_remarks or "").strip()
            else "\n"
        )
        message = (
            f"Dear {student.full_name},\n\n"
            f"Your enrollment request for \"{course_name}\" was not approved at this time."
            f"{remarks_line}\n"
            "Please contact the English World Academy office if you have any questions.\n\n"
            "Best regards,\n"
            "English World Academy"
        )

    return send_safe_email(
        subject=subject,
        message=message,
        recipient_list=[student.email],
        context_label=f"enrollment_{enrollment.status}:enrollment_id={enrollment.id}",
    )


def send_student_account_welcome_email(student) -> bool:
    """
    Notify a newly created student that their portal account is active.
    Never includes temporary or plaintext passwords.
    """
    subject = "Welcome to English World Academy Student Portal"
    message = (
        f"Dear {student.full_name},\n\n"
        "Your English World Academy Student Portal account has been created.\n"
        f"Sign in at {_portal_base_url()}/login using the temporary credentials provided "
        "by the academy office. You will be asked to set a new password on your first login.\n\n"
        "Best regards,\n"
        "English World Academy"
    )
    return send_safe_email(
        subject=subject,
        message=message,
        recipient_list=[student.email],
        context_label=f"student_welcome:student_id={student.id}",
    )


def send_student_password_reset_notice(student) -> bool:
    """
    Notify a student that an administrator reset their portal password.
    Never includes temporary or plaintext passwords.
    """
    subject = "English World Academy - Student Portal Password Reset"
    message = (
        f"Dear {student.full_name},\n\n"
        "An administrator has reset your English World Academy Student Portal password.\n"
        f"Please sign in at {_portal_base_url()}/login using the one-time temporary password "
        "shared securely by the academy office. You will be required to choose a new password.\n\n"
        "If you did not expect this change, please contact the academy office immediately.\n\n"
        "Best regards,\n"
        "English World Academy"
    )
    return send_safe_email(
        subject=subject,
        message=message,
        recipient_list=[student.email],
        context_label=f"student_password_reset_notice:student_id={student.id}",
    )
