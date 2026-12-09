from django.contrib import admin
from .models import (
    Contact,
    Course,
    CourseEnrollment,
    Gallery,
    LoginAttemptTracker,
    Review,
    StudentProfile,
    Page,
    Banner,
    FAQ,
    Announcement,
    AssessmentQuiz,
    GrammarLesson,
    ListeningComprehension,
    ReadingComprehension,
    StudentLearningProgress,
    StudentQuizAttempt,
    VocabularyWord,
)


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "duration", "fee", "is_active", "created_at")
    list_editable = ("is_active",)
    list_filter = ("category", "is_active", "created_at")
    search_fields = ("name", "description")
    ordering = ("name",)


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ("full_name", "email", "phone", "user")
    search_fields = ("full_name", "email", "phone", "user__username")
    ordering = ("full_name",)


@admin.register(CourseEnrollment)
class CourseEnrollmentAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "enrolled_at", "status")
    list_editable = ("status",)
    list_filter = ("status", "course", "enrolled_at")
    search_fields = ("student__full_name", "student__email", "course__name")
    ordering = ("-enrolled_at",)
    readonly_fields = ("enrolled_at",)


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
        "status",
        "created_at",
        "resolved_at",
    )
    list_editable = ("status",)
    search_fields = (
        "full_name",
        "email",
        "phone",
        "message",
        "admin_notes",
    )
    list_filter = (
        "status",
        "created_at",
        "resolved_at",
    )
    ordering = (
        "-created_at",
    )
    list_display_links = ("full_name", "email")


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


@admin.register(LoginAttemptTracker)
class LoginAttemptTrackerAdmin(admin.ModelAdmin):
    list_display = (
        "scope",
        "identifier",
        "failed_attempts",
        "first_failed_at",
        "last_failed_at",
        "blocked_until",
    )
    list_filter = ("scope", "blocked_until")
    search_fields = ("identifier",)
    ordering = ("-last_failed_at",)


@admin.register(Page)
class PageAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("title", "slug", "content")
    prepopulated_fields = {"slug": ("title",)}


@admin.register(Banner)
class BannerAdmin(admin.ModelAdmin):
    list_display = ("title", "display_order", "is_published", "created_at")
    list_filter = ("is_published",)
    search_fields = ("title", "description")


@admin.register(FAQ)
class FAQAdmin(admin.ModelAdmin):
    list_display = ("question", "category", "display_order", "is_published")
    list_filter = ("is_published", "category")
    search_fields = ("question", "answer")


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ("title", "badge_label", "published_date", "is_published")
    list_filter = ("is_published", "published_date")
    search_fields = ("title", "content")


@admin.register(GrammarLesson)
class GrammarLessonAdmin(admin.ModelAdmin):
    list_display = ("title", "topic", "difficulty", "is_published", "created_at")
    list_filter = ("difficulty", "is_published", "topic")
    search_fields = ("title", "topic", "explanation")


@admin.register(VocabularyWord)
class VocabularyWordAdmin(admin.ModelAdmin):
    list_display = ("word", "topic", "difficulty", "part_of_speech", "is_published")
    list_filter = ("difficulty", "is_published", "topic")
    search_fields = ("word", "topic", "definition")


@admin.register(ReadingComprehension)
class ReadingComprehensionAdmin(admin.ModelAdmin):
    list_display = ("title", "difficulty", "is_published", "created_at")
    list_filter = ("difficulty", "is_published")
    search_fields = ("title", "passage")


@admin.register(ListeningComprehension)
class ListeningComprehensionAdmin(admin.ModelAdmin):
    list_display = ("title", "difficulty", "is_published", "created_at")
    list_filter = ("difficulty", "is_published")
    search_fields = ("title", "description")


@admin.register(AssessmentQuiz)
class AssessmentQuizAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "difficulty", "time_limit_minutes", "pass_percentage", "is_published")
    list_filter = ("difficulty", "is_published", "category")
    search_fields = ("title", "description")


@admin.register(StudentLearningProgress)
class StudentLearningProgressAdmin(admin.ModelAdmin):
    list_display = ("student", "activity_type", "activity_id", "score", "completed_at")
    list_filter = ("activity_type", "completed_at")
    search_fields = ("student__full_name", "student__email")


@admin.register(StudentQuizAttempt)
class StudentQuizAttemptAdmin(admin.ModelAdmin):
    list_display = ("student", "quiz", "auto_graded_score", "total_auto_marks", "passed", "is_fully_evaluated", "submitted_at")
    list_filter = ("passed", "is_fully_evaluated", "submitted_at")
    search_fields = ("student__full_name", "student__email", "quiz__title")
