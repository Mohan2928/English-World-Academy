from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.core.validators import RegexValidator
from django.db import models
from django.db.models.functions import Lower


class Contact(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        IN_PROGRESS = "in_progress", "In Progress"
        RESOLVED = "resolved", "Resolved"
        ARCHIVED = "archived", "Archived"

    full_name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=15)
    message = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.NEW,
        db_index=True,
    )
    admin_notes = models.TextField(blank=True, default="")
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Contact Enquiry"
        verbose_name_plural = "Contact Enquiries"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.full_name} ({self.get_status_display()})"


class Review(models.Model):
    RATING_CHOICES = [(i, i) for i in range(1, 6)]

    name = models.CharField(max_length=100)
    rating = models.PositiveSmallIntegerField(choices=RATING_CHOICES, default=5)
    message = models.TextField()
    approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Student Review"
        verbose_name_plural = "Student Reviews"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.rating}\u2605)"

    def star_range(self):
        return range(self.rating)

    def empty_star_range(self):
        return range(5 - self.rating)


class Gallery(models.Model):
    title = models.CharField(max_length=100)
    image = models.ImageField(upload_to="gallery/")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Gallery Image"
        verbose_name_plural = "Gallery Images"
        ordering = ["-uploaded_at"]

    def __str__(self):
        return self.title


class StudentProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_profile",
    )
    full_name = models.CharField(max_length=150)
    email = models.EmailField(max_length=150)
    phone = models.CharField(
        max_length=15,
        validators=[
            RegexValidator(
                regex=r"^\+?[0-9\s()-]{7,15}$",
                message="Enter a valid phone number.",
            ),
        ],
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                name="website_student_email_ci_unique",
            ),
        ]
        ordering = ["full_name"]

    def __str__(self):
        return self.full_name


class Course(models.Model):
    class Category(models.TextChoices):
        SPOKEN_ENGLISH = "spoken", "Spoken English"
        EXAM_PREPARATION = "exam", "Exam Preparation"
        CAREER_DEVELOPMENT = "career", "Career Development"
        COMMUNICATION = "communication", "Communication Skills"

    name = models.CharField(max_length=150)
    description = models.TextField()
    duration = models.CharField(max_length=100)
    fee = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    image = models.ImageField(upload_to="courses/", blank=True)
    category = models.CharField(max_length=32, choices=Category.choices)
    is_active = models.BooleanField(default=True)
    is_public = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class AuditLog(models.Model):
    """Append-only audit record for sensitive administrative/security actions.
    Never store passwords, temporary passwords, reset tokens, or secrets."""

    class Action(models.TextChoices):
        STUDENT_CREATED = "student_created", "Student created"
        STUDENT_DEACTIVATED = "student_deactivated", "Student deactivated"
        STUDENT_UPDATED = "student_updated", "Student updated"
        ENROLLMENT_APPROVED = "enrollment_approved", "Enrollment approved"
        ENROLLMENT_REJECTED = "enrollment_rejected", "Enrollment rejected"
        ENROLLMENT_UPDATED = "enrollment_updated", "Enrollment updated"
        ADMIN_LOGIN = "admin_login", "Admin login"
        STUDENT_PASSWORD_CHANGED = "student_password_changed", "Student password changed"
        COURSE_CREATED = "course_created", "Course created"
        COURSE_UPDATED = "course_updated", "Course updated"
        COURSE_DEACTIVATED = "course_deactivated", "Course deactivated"
        COURSE_ACTIVATED = "course_activated", "Course activated"
        COURSE_DELETED = "course_deleted", "Course deleted"
        MATERIAL_UPLOADED = "material_uploaded", "Material uploaded"
        MATERIAL_UPDATED = "material_updated", "Material updated"
        MATERIAL_DELETED = "material_deleted", "Material deleted"
        ENQUIRY_STATUS_UPDATED = "enquiry_status_updated", "Enquiry status updated"
        ENQUIRY_NOTES_UPDATED = "enquiry_notes_updated", "Enquiry notes updated"
        ENQUIRY_DELETED = "enquiry_deleted", "Enquiry deleted"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_actions",
    )
    action = models.CharField(max_length=64, choices=Action.choices)
    target_type = models.CharField(max_length=64, blank=True)
    target_id = models.CharField(max_length=64, blank=True)
    summary = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.action} ({self.target_type}:{self.target_id})"


class StudentAccountSecurity(models.Model):
    """Security state for student accounts (e.g. mandatory first-login password change)."""

    student = models.OneToOneField(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="security",
    )
    must_change_password = models.BooleanField(default=False)
    password_changed_at = models.DateTimeField(null=True, blank=True)
    agreed_to_terms = models.BooleanField(default=False)
    agreed_to_terms_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Student account security"

    def __str__(self):
        return f"Security for {self.student_id}"


class CourseEnrollment(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.PROTECT,
        related_name="enrollments",
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.PROTECT,
        related_name="enrollments",
    )
    enrolled_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )
    admin_remarks = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["student", "course"],
                name="website_unique_student_course_enrollment",
            ),
        ]
        ordering = ["-enrolled_at"]

    def __str__(self):
        return f"{self.student} — {self.course}"


protected_media_storage = FileSystemStorage(location=settings.PROTECTED_MEDIA_ROOT)


def get_protected_media_storage():
    """Return protected media FileSystemStorage resolved from settings at runtime."""
    return FileSystemStorage(location=settings.PROTECTED_MEDIA_ROOT)


class CourseMaterial(models.Model):
    class MaterialType(models.TextChoices):
        DOCUMENT = "document", "PDF Document / Notes"
        ARCHIVE = "archive", "ZIP Resource Bundle"
        VIDEO = "video", "Recorded Lesson Video"
        YOUTUBE = "youtube", "YouTube Video Link"

    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="materials",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    material_type = models.CharField(max_length=20, choices=MaterialType.choices)
    file = models.FileField(
        upload_to="course_materials/%Y/%m/",
        storage=get_protected_media_storage,
        null=True,
        blank=True,
    )
    file_size = models.BigIntegerField(null=True, blank=True)
    mime_type = models.CharField(max_length=100, blank=True)
    youtube_url = models.URLField(max_length=500, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.course.name} - {self.title} ({self.material_type})"


class LoginAttemptTracker(models.Model):
    """
    Tracks failed login attempts for student and admin authentication.
    Enforces maximum 5 failed attempts within 5 minutes, followed by a 1-hour block.
    """
    SCOPE_STUDENT = "student"
    SCOPE_ADMIN = "admin"
    SCOPE_CHOICES = (
        (SCOPE_STUDENT, "Student"),
        (SCOPE_ADMIN, "Admin"),
    )

    scope = models.CharField(max_length=20, choices=SCOPE_CHOICES)
    identifier = models.CharField(max_length=255, db_index=True)
    failed_attempts = models.PositiveIntegerField(default=0)
    first_failed_at = models.DateTimeField(null=True, blank=True)
    last_failed_at = models.DateTimeField(null=True, blank=True)
    blocked_until = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        verbose_name = "Login attempt tracker"
        verbose_name_plural = "Login attempt trackers"
        unique_together = ("scope", "identifier")
        indexes = [
            models.Index(fields=["scope", "identifier"]),
            models.Index(fields=["blocked_until"]),
        ]

    def __str__(self):
        return f"{self.scope}:{self.identifier} ({self.failed_attempts} fails)"


class Page(models.Model):
    """Website custom pages with rich content and SEO metadata."""
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, unique=True)
    content = models.TextField(blank=True)
    seo_title = models.CharField(max_length=200, blank=True)
    seo_description = models.TextField(blank=True)
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Page"
        verbose_name_plural = "Pages"
        ordering = ["title"]

    def __str__(self):
        return f"{self.title} ({'Published' if self.is_published else 'Draft'})"


class Banner(models.Model):
    """Homepage banners with image, title, description, and display order."""
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="banners/")
    link_url = models.CharField(max_length=500, blank=True)
    display_order = models.PositiveIntegerField(default=0, db_index=True)
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Banner"
        verbose_name_plural = "Banners"
        ordering = ["display_order", "-created_at"]

    def __str__(self):
        return f"{self.title} (#{self.display_order})"


class FAQ(models.Model):
    """Frequently Asked Questions with display order and publish status."""
    question = models.CharField(max_length=300)
    answer = models.TextField()
    category = models.CharField(max_length=100, blank=True, default="General")
    display_order = models.PositiveIntegerField(default=0, db_index=True)
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "FAQ"
        verbose_name_plural = "FAQs"
        ordering = ["display_order", "created_at"]

    def __str__(self):
        return self.question


class Announcement(models.Model):
    """Academy notices and announcements with publication dates."""
    title = models.CharField(max_length=200)
    content = models.TextField()
    badge_label = models.CharField(max_length=50, blank=True, default="Notice")
    is_published = models.BooleanField(default=True, db_index=True)
    published_date = models.DateField(auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Announcement"
        verbose_name_plural = "Announcements"
        ordering = ["-published_date", "-created_at"]

    def __str__(self):
        return f"{self.title} ({self.published_date})"


# =============================================================================
# Module 9: Online English Learning Models
# =============================================================================

class DifficultyLevel(models.TextChoices):
    BEGINNER = "beginner", "Beginner"
    INTERMEDIATE = "intermediate", "Intermediate"
    ADVANCED = "advanced", "Advanced"


class GrammarLesson(models.Model):
    """Grammar lesson organized by course, topic, and difficulty with explanation, examples, and exercises."""
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="grammar_lessons",
        db_index=True,
    )
    title = models.CharField(max_length=200)
    topic = models.CharField(max_length=150, db_index=True)
    difficulty = models.CharField(max_length=20, choices=DifficultyLevel.choices, default=DifficultyLevel.BEGINNER, db_index=True)
    explanation = models.TextField(help_text="Detailed grammar rule explanations")
    examples = models.JSONField(default=list, blank=True, help_text="List of example sentences with explanations")
    exercises = models.JSONField(
        default=list,
        blank=True,
        help_text="Interactive practice exercises: list of dicts with question, options (list), correct_answer, explanation",
    )
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Grammar Lesson"
        verbose_name_plural = "Grammar Lessons"
        ordering = ["difficulty", "topic", "title"]
        indexes = [models.Index(fields=["course", "is_published"])]

    def __str__(self):
        return f"[{self.get_difficulty_display()}] {self.topic} - {self.title}"


class VocabularyWord(models.Model):
    """Vocabulary entry organized by course, topic, and difficulty with meanings, pronunciation, and examples."""
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="vocabulary_words",
        db_index=True,
    )
    word = models.CharField(max_length=100, db_index=True)
    topic = models.CharField(max_length=150, db_index=True)
    difficulty = models.CharField(max_length=20, choices=DifficultyLevel.choices, default=DifficultyLevel.BEGINNER, db_index=True)
    part_of_speech = models.CharField(max_length=50, blank=True, help_text="Noun, Verb, Adjective, etc.")
    pronunciation = models.CharField(max_length=100, blank=True, help_text="Phonetic transcription or pronunciation guide")
    definition = models.TextField()
    example_sentences = models.JSONField(default=list, blank=True, help_text="List of example usage sentences")
    practice_questions = models.JSONField(default=list, blank=True, help_text="Practice multiple-choice questions for the word")
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Vocabulary Word"
        verbose_name_plural = "Vocabulary Words"
        ordering = ["difficulty", "topic", "word"]
        indexes = [models.Index(fields=["course", "is_published"])]

    def __str__(self):
        return f"{self.word} ({self.topic} - {self.get_difficulty_display()})"


class ReadingComprehension(models.Model):
    """Reading passage with questions (MCQ and written answer)."""
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reading_comprehensions",
        db_index=True,
    )
    title = models.CharField(max_length=200)
    passage = models.TextField(help_text="Reading text / passage")
    difficulty = models.CharField(max_length=20, choices=DifficultyLevel.choices, default=DifficultyLevel.BEGINNER, db_index=True)
    questions = models.JSONField(
        default=list,
        help_text="List of questions: dicts with id, question, question_type (mcq or written), options (list), correct_answer, explanation",
    )
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Reading Comprehension"
        verbose_name_plural = "Reading Comprehensions"
        ordering = ["difficulty", "title"]
        indexes = [models.Index(fields=["course", "is_published"])]

    def __str__(self):
        return f"[{self.get_difficulty_display()}] {self.title}"


class ListeningComprehension(models.Model):
    """Audio-based lesson with questions, stored in protected media."""
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="listening_comprehensions",
        db_index=True,
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    audio_file = models.FileField(
        upload_to="listening_audio/%Y/%m/",
        storage=get_protected_media_storage,
        help_text="MP3, WAV, AAC, or OGG audio file",
    )
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    difficulty = models.CharField(max_length=20, choices=DifficultyLevel.choices, default=DifficultyLevel.BEGINNER, db_index=True)
    questions = models.JSONField(
        default=list,
        help_text="List of listening questions: id, question, question_type, options, correct_answer, explanation",
    )
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Listening Comprehension"
        verbose_name_plural = "Listening Comprehensions"
        ordering = ["difficulty", "title"]
        indexes = [models.Index(fields=["course", "is_published"])]

    def __str__(self):
        return f"[{self.get_difficulty_display()}] {self.title}"


class AssessmentQuiz(models.Model):
    """Timed or untimed assessment quiz with mixed question types."""
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="assessment_quizzes",
        db_index=True,
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=100, default="General English", db_index=True)
    difficulty = models.CharField(max_length=20, choices=DifficultyLevel.choices, default=DifficultyLevel.BEGINNER, db_index=True)
    time_limit_minutes = models.PositiveIntegerField(default=15, help_text="Time limit in minutes (0 for unlimited)")
    pass_percentage = models.PositiveIntegerField(default=60)
    questions = models.JSONField(
        default=list,
        help_text="List of questions: id, question, question_type (mcq or written), options, correct_answer, marks, explanation",
    )
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Assessment Quiz"
        verbose_name_plural = "Assessment Quizzes"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["course", "is_published"])]

    def __str__(self):
        return f"{self.title} ({self.get_difficulty_display()})"


class StudentLearningProgress(models.Model):
    """Tracks completed lessons, vocabulary words, and activities per student."""
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="learning_progress",
    )
    activity_type = models.CharField(
        max_length=30,
        choices=[
            ("grammar", "Grammar Lesson"),
            ("vocabulary", "Vocabulary Word"),
            ("reading", "Reading Comprehension"),
            ("listening", "Listening Comprehension"),
        ],
        db_index=True,
    )
    activity_id = models.PositiveIntegerField(db_index=True)
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    completed_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Student Learning Progress"
        verbose_name_plural = "Student Learning Progress"
        unique_together = ("student", "activity_type", "activity_id")
        ordering = ["-completed_at"]

    def __str__(self):
        return f"{self.student.full_name} - {self.activity_type}:{self.activity_id}"


class StudentQuizAttempt(models.Model):
    """Stores quiz submissions, answers, scores, and evaluation state."""
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="quiz_attempts",
    )
    quiz = models.ForeignKey(
        AssessmentQuiz,
        on_delete=models.CASCADE,
        related_name="attempts",
    )
    answers = models.JSONField(default=dict, help_text="Submitted answers mapping question_id -> student answer")
    auto_graded_score = models.DecimalField(max_digits=6, decimal_places=2, default=0.00)
    total_auto_marks = models.DecimalField(max_digits=6, decimal_places=2, default=0.00)
    written_answers = models.JSONField(default=dict, blank=True, help_text="Written answers awaiting or having instructor marks")
    is_fully_evaluated = models.BooleanField(default=True, help_text="False if pending manual written answer grading")
    passed = models.BooleanField(default=False)
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Student Quiz Attempt"
        verbose_name_plural = "Student Quiz Attempts"
        ordering = ["-submitted_at"]

    def __str__(self):
        return f"{self.student.full_name} - {self.quiz.title} ({self.auto_graded_score}/{self.total_auto_marks})"



