from django.contrib import admin
from .models import Contact, Gallery, Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "rating",
        "approved",
        "created_at",
    )

    list_editable = (
        "approved",
    )

    list_filter = (
        "approved",
        "rating",
        "created_at",
    )

    search_fields = (
        "name",
        "message",
    )

    ordering = (
        "-created_at",
    )


@admin.register(Contact)
class ContactAdmin(admin.ModelAdmin):
    list_display = (
        "full_name",
        "email",
        "phone",
        "created_at",
    )

    search_fields = (
        "full_name",
        "email",
        "phone",
    )

    list_filter = (
        "created_at",
    )

    ordering = (
        "-created_at",
    )


@admin.register(Gallery)
class GalleryAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "uploaded_at",
    )

    search_fields = (
        "title",
    )

    ordering = (
        "-uploaded_at",
    )