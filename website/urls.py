from django.urls import path
from . import views

urlpatterns = [
    # Home Page
    path("", views.home, name="home"),

    # About Page
    path("about/", views.about, name="about"),

    # Courses Page
    path("courses/", views.courses, name="courses"),

    # Gallery Page
    path("gallery/", views.gallery, name="gallery"),

    # Contact Page
    path("contact/", views.contact, name="contact"),
]