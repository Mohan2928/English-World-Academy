
from functools import wraps

from django.contrib import messages
from django.contrib.auth import (
    authenticate,
    get_user_model,
    login as auth_login,
    logout as auth_logout,
)
from django.contrib.auth.decorators import login_required
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404, render, redirect
from django.urls import reverse
from django.views.decorators.http import require_POST

from .forms import (
    ContactForm,
    ReviewForm,
    StudentLoginForm,
    StudentProfileForm,
    StudentRegistrationForm,
)
from .models import Course, CourseEnrollment, Gallery, LoginAttemptTracker, Review, StudentProfile
from .security_lockout import check_login_blocked, record_failed_login, record_successful_login

User = get_user_model()


def home(request):
    review_form = ReviewForm()
    contact_form = ContactForm()

    if request.method == "POST":
        if "submit_review" in request.POST:
            review_form = ReviewForm(request.POST)

            if review_form.is_valid():
                review = review_form.save(commit=False)
                review.approved = False
                review.save()

                messages.success(
                    request,
                    "Thank you! Your review has been submitted "
                    "and will appear once approved.",
                    extra_tags="review",
                )
                return redirect(reverse("home") + "#testimonials")
        else:
            contact_form = ContactForm(request.POST)

            if contact_form.is_valid():
                contact_form.save()
                messages.success(
                    request,
                    "Thank you! Your enquiry has been submitted successfully.",
                    extra_tags="contact",
                )
                return redirect(reverse("home") + "#contact")

    reviews = Review.objects.filter(approved=True)[:6]

    return render(
        request,
        "index.html",
        {
            "review_form": review_form,
            "contact_form": contact_form,
            "reviews": reviews,
        }
    )


def about(request):
    return render(request, "about.html")


def courses(request):
    available_courses = Course.objects.filter(is_active=True, is_public=True).order_by("id")
    return render(
        request,
        "courses.html",
        {
            "courses": available_courses,
            "course_count": available_courses.count(),
        },
    )


def course_detail(request, pk):
    course = get_object_or_404(Course, pk=pk, is_active=True, is_public=True)
    existing_enrollment = None
    is_student = False
    if request.user.is_authenticated:
        try:
            student = request.user.student_profile
        except StudentProfile.DoesNotExist:
            pass
        else:
            is_student = True
            existing_enrollment = CourseEnrollment.objects.filter(
                student=student,
                course=course,
            ).first()

    return render(
        request,
        "course_detail.html",
        {
            "course": course,
            "existing_enrollment": existing_enrollment,
            "is_student": is_student,
        },
    )


def student_profile_required(view_func):
    @wraps(view_func)
    def wrapped(request, *args, **kwargs):
        try:
            request.student_profile = request.user.student_profile
        except StudentProfile.DoesNotExist:
            messages.error(request, "A student account is required to view that page.")
            return redirect("home")
        return view_func(request, *args, **kwargs)

    return wrapped


def student_register(request):
    """Public self-registration is disabled. Student accounts are admin-provisioned only."""
    messages.error(request, "Public student registration is disabled. Contact the academy administration.")
    return redirect("student_login")


def student_login(request):
    form = StudentLoginForm(request.POST if request.method == "POST" else None)
    if request.method == "POST" and form.is_valid():
        email = form.cleaned_data["email"].strip().lower()
        is_blocked, remaining_sec = check_login_blocked(LoginAttemptTracker.SCOPE_STUDENT, email)
        if is_blocked:
            remaining_mins = max(1, (remaining_sec + 59) // 60)
            form.add_error(
                None,
                f"Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again in {remaining_mins} minutes.",
            )
        else:
            user = authenticate(request, username=email, password=form.cleaned_data["password"])
            if user is not None:
                try:
                    user.student_profile
                except StudentProfile.DoesNotExist:
                    now_blocked, _, _ = record_failed_login(LoginAttemptTracker.SCOPE_STUDENT, email)
                    if now_blocked:
                        form.add_error(
                            None,
                            "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later.",
                        )
                    else:
                        form.add_error(None, "The email address or password is incorrect.")
                else:
                    record_successful_login(LoginAttemptTracker.SCOPE_STUDENT, email)
                    auth_login(request, user)
                    messages.success(request, "You are now signed in.")
                    return redirect("student_dashboard")
            else:
                now_blocked, _, _ = record_failed_login(LoginAttemptTracker.SCOPE_STUDENT, email)
                if now_blocked:
                    form.add_error(
                        None,
                        "Too many failed login attempts. Account is temporarily blocked for 1 hour. Please try again later.",
                    )
                else:
                    form.add_error(None, "The email address or password is incorrect.")

    return render(request, "student_login.html", {"form": form})


@require_POST
def student_logout(request):
    auth_logout(request)
    messages.success(request, "You have been signed out.")
    return redirect("home")


@login_required(login_url="student_login")
@student_profile_required
def student_dashboard(request):
    enrollments = request.student_profile.enrollments.select_related("course")
    return render(
        request,
        "student_dashboard.html",
        {
            "student": request.student_profile,
            "enrollments": enrollments[:5],
        },
    )


@login_required(login_url="student_login")
@student_profile_required
def student_profile(request):
    form = StudentProfileForm(
        request.POST if request.method == "POST" else None,
        instance=request.student_profile,
    )
    if request.method == "POST" and form.is_valid():
        with transaction.atomic():
            form.save()
            request.user.first_name = request.student_profile.full_name
            request.user.save(update_fields=["first_name"])
        messages.success(request, "Your profile has been updated.")
        return redirect("student_profile")

    return render(
        request,
        "student_profile.html",
        {
            "student": request.student_profile,
            "form": form,
        },
    )


@login_required(login_url="student_login")
@student_profile_required
def student_enrollments(request):
    enrollments = request.student_profile.enrollments.select_related("course")
    return render(
        request,
        "student_enrollments.html",
        {
            "student": request.student_profile,
            "enrollments": enrollments,
        },
    )


@login_required(login_url="student_login")
@student_profile_required
@require_POST
def enroll_in_course(request, pk):
    course = get_object_or_404(Course, pk=pk, is_active=True)
    _, created = CourseEnrollment.objects.get_or_create(
        student=request.student_profile,
        course=course,
    )
    if created:
        messages.success(request, "Your enrollment request is pending approval.")
    else:
        messages.info(request, "You already have an enrollment for this course.")
    return redirect("course_detail", pk=course.pk)


def gallery(request):
    images = Gallery.objects.all()

    return render(
        request,
        "gallery.html",
        {
            "images": images,
        }
    )


def contact(request):
    if request.method == "POST":
        form = ContactForm(request.POST)

        if form.is_valid():
            form.save()

            messages.success(
                request,
                "Thank you! Your enquiry has been submitted successfully.",
                extra_tags="contact",
            )
            return redirect("contact")

    else:
        form = ContactForm()

    return render(
        request,
        "contact.html",
        {
            "form": form,
        }
    )
