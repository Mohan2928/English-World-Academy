from django.urls import include, path
from . import views

urlpatterns = [
    path("api/", include("website.api_urls")),
    # Home Page
    path("", views.home, name="home"),

    # About Page
    path("about/", views.about, name="about"),

    # Courses Page
    path("courses/", views.courses, name="courses"),
    path("courses/<int:pk>/", views.course_detail, name="course_detail"),
    path(
        "courses/<int:pk>/enroll/",
        views.enroll_in_course,
        name="enroll_in_course",
    ),

    # Student account and enrollment pages
    path("students/register/", views.student_register, name="student_register"),
    path("students/login/", views.student_login, name="student_login"),
    path("students/logout/", views.student_logout, name="student_logout"),
    path("students/dashboard/", views.student_dashboard, name="student_dashboard"),
    path("students/profile/", views.student_profile, name="student_profile"),
    path(
        "students/enrollments/",
        views.student_enrollments,
        name="student_enrollments",
    ),

    # Gallery Page
    path("gallery/", views.gallery, name="gallery"),

    # Contact Page
    path("contact/", views.contact, name="contact"),
]