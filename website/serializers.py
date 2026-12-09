import os
from rest_framework import serializers

from .forms import StudentRegistrationForm
from .models import (
    Contact,
    Course,
    CourseEnrollment,
    CourseMaterial,
    Gallery,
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


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contact
        fields = ("id", "full_name", "email", "phone", "message", "created_at")
        read_only_fields = ("id", "created_at")

    def validate_full_name(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Full name cannot be blank.")
        if len(val) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return val

    def validate_phone(self, value):
        import re
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Phone number cannot be blank.")
        if not re.match(r"^\+?[0-9\s()-]{7,15}$", val):
            raise serializers.ValidationError("Enter a valid phone number (7 to 15 digits).")
        return val

    def validate_message(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Message cannot be blank.")
        if len(val) < 5:
            raise serializers.ValidationError("Message must be at least 5 characters.")
        return val


def parse_demo_details(message: str) -> dict:
    if not message:
        return {"is_demo": False, "demo_course": None, "demo_batch": None, "demo_notes": None}

    msg_upper = message.upper()
    is_demo = "[FREE DEMO" in msg_upper
    if not is_demo:
        return {"is_demo": False, "demo_course": None, "demo_batch": None, "demo_notes": None}

    course = None
    batch = None
    notes = None

    for line in message.splitlines():
        line_clean = line.strip().lstrip("•-* ").strip()
        lower_line = line_clean.lower()
        if lower_line.startswith("course:"):
            course = line_clean[7:].strip()
        elif lower_line.startswith("preferred batch:"):
            batch = line_clean[16:].strip()
        elif lower_line.startswith("notes:"):
            notes = line_clean[6:].strip()

    return {
        "is_demo": True,
        "demo_course": course,
        "demo_batch": batch,
        "demo_notes": notes,
    }


class AdminContactSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    is_demo = serializers.SerializerMethodField()
    demo_course = serializers.SerializerMethodField()
    demo_batch = serializers.SerializerMethodField()
    demo_notes = serializers.SerializerMethodField()

    class Meta:
        model = Contact
        fields = (
            "id",
            "full_name",
            "email",
            "phone",
            "message",
            "status",
            "status_label",
            "admin_notes",
            "resolved_at",
            "created_at",
            "is_demo",
            "demo_course",
            "demo_batch",
            "demo_notes",
        )
        read_only_fields = (
            "id",
            "created_at",
            "is_demo",
            "demo_course",
            "demo_batch",
            "demo_notes",
        )

    def _get_demo_info(self, obj):
        if not hasattr(self, "_cached_demo_info"):
            self._cached_demo_info = {}
        if obj.id not in self._cached_demo_info:
            self._cached_demo_info[obj.id] = parse_demo_details(obj.message)
        return self._cached_demo_info[obj.id]

    def get_is_demo(self, obj):
        return self._get_demo_info(obj)["is_demo"]

    def get_demo_course(self, obj):
        return self._get_demo_info(obj)["demo_course"]

    def get_demo_batch(self, obj):
        return self._get_demo_info(obj)["demo_batch"]

    def get_demo_notes(self, obj):
        return self._get_demo_info(obj)["demo_notes"]


class AdminContactUpdateSerializer(serializers.ModelSerializer):
    status = serializers.ChoiceField(choices=Contact.Status.choices, required=False)
    admin_notes = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = Contact
        fields = ("status", "admin_notes")


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ("id", "name", "rating", "message", "approved", "created_at")
        read_only_fields = ("id", "approved", "created_at")


class GallerySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Gallery
        fields = ("id", "title", "image", "image_url", "uploaded_at")
        read_only_fields = fields

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url


class AdminReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ("id", "name", "rating", "message", "approved", "created_at")
        read_only_fields = ("id", "created_at")

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


class AdminGallerySerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    image = serializers.FileField(required=False)

    class Meta:
        model = Gallery
        fields = ("id", "title", "image", "image_url", "uploaded_at")
        read_only_fields = ("id", "uploaded_at")

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def validate_title(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Title cannot be blank.")
        if len(val) < 2:
            raise serializers.ValidationError("Title must be at least 2 characters.")
        return val

    def validate_image(self, value):
        if not value:
            return value
        max_size = 5 * 1024 * 1024  # 5 MB
        if value.size > max_size:
            raise serializers.ValidationError("Image file size must not exceed 5 MB.")

        allowed_exts = [".jpg", ".jpeg", ".png", ".webp", ".gif"]
        ext = os.path.splitext(value.name)[1].lower() if value.name else ""
        if ext and ext not in allowed_exts:
            raise serializers.ValidationError("Invalid file extension. Only .jpg, .jpeg, .png, .webp, and .gif are allowed.")

        allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
        content_type = getattr(value, "content_type", "")
        if content_type and content_type not in allowed_types:
            raise serializers.ValidationError("Invalid image type. Only JPEG, PNG, WEBP, and GIF are allowed.")

        # Verify image integrity with Pillow
        try:
            from PIL import Image
            img = Image.open(value)
            img.verify()
            if hasattr(value, "seek"):
                value.seek(0)
        except Exception:
            raise serializers.ValidationError("Upload a valid image. The file you uploaded was either not an image or a corrupted image.")

        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("image"):
            raise serializers.ValidationError({"image": "Image file is required."})
        return attrs


OFFICIAL_COURSE_METADATA = {
    "English for Banking & SSC Exams": {
        "category_label": "Banking & SSC Exams",
        "target_audience": "IBPS, SBI, RBI, SSC CGL, SSC CHSL and related examinations.",
        "topics": [
            "English Grammar",
            "Vocabulary and Word Usage",
            "Reading Comprehension",
            "Error Detection and Sentence Correction",
            "Cloze Tests and Para Jumbles",
            "Previous Year Questions and Mock Tests",
        ],
    },
    "English for Government & State-Level Exams": {
        "category_label": "Government & State Exams",
        "target_audience": "KPSC, UPSC, RRB and other government recruitment examinations.",
        "topics": [
            "English Grammar and Usage",
            "Vocabulary Development",
            "Reading Comprehension",
            "Sentence Improvement",
            "Precis and Essay Writing",
            "Exam-Oriented Practice and Mock Tests",
        ],
    },
    "Spoken English for Kids": {
        "category_label": "Kids Spoken English",
        "target_audience": "Children aged 5–10 years.",
        "topics": [
            "Basic English Words",
            "Greetings and Introductions",
            "Simple Sentence Formation",
            "Pronunciation Practice",
            "Storytelling and Fun Activities",
            "Everyday Conversations",
        ],
    },
    "Spoken English for School Students": {
        "category_label": "School Spoken English",
        "target_audience": "School students aged 11–17 years.",
        "topics": [
            "Daily English Conversations",
            "Speaking Fluency",
            "Pronunciation",
            "Vocabulary Building",
            "Confidence Building",
            "Classroom Communication",
        ],
    },
    "School English Grammar & Communication": {
        "category_label": "School Grammar & Communication",
        "target_audience": "School students.",
        "topics": [
            "Grammar Fundamentals",
            "Tenses and Parts of Speech",
            "Sentence Formation",
            "Reading and Writing Skills",
            "Spoken English Practice",
            "Practical Exercises",
        ],
    },
    "Spoken English & Fluency": {
        "category_label": "Spoken English & Fluency",
        "target_audience": "Beginners, college students and adults.",
        "topics": [
            "Everyday English Communication",
            "Conversation Practice",
            "Pronunciation Improvement",
            "Vocabulary Development",
            "Fluency Training",
            "Real-Life Speaking Activities",
        ],
    },
    "English Grammar & Vocabulary": {
        "category_label": "Grammar & Vocabulary",
        "target_audience": "All learners.",
        "topics": [
            "Grammar Rules",
            "Tenses and Parts of Speech",
            "Sentence Construction",
            "Vocabulary Development",
            "Common English Errors",
            "Practical Grammar Exercises",
        ],
    },
    "Interview Skills, Public Speaking & Personality Development": {
        "category_label": "Interview & Personality Development",
        "target_audience": "College students and job seekers.",
        "topics": [
            "Interview Preparation",
            "Group Discussion",
            "Resume and Self-Introduction",
            "Public Speaking",
            "Presentation Skills",
            "Professional Communication",
            "Confidence and Personality Development",
        ],
    },
}


class CourseSerializer(serializers.ModelSerializer):
    """Public/student-safe course serializer. Course fee is intentionally excluded."""
    image_url = serializers.SerializerMethodField()
    category_label = serializers.SerializerMethodField()
    target_audience = serializers.SerializerMethodField()
    topics = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = (
            "id", "name", "description", "duration", "image",
            "image_url", "category", "category_label", "target_audience", "topics", "is_active", "created_at",
        )
        read_only_fields = fields

    def get_category_label(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("category_label") or obj.get_category_display()

    def get_target_audience(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("target_audience", "")

    def get_topics(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("topics", [])

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url


class AdminCourseSerializer(serializers.ModelSerializer):
    """Authorized-admin course serializer. Preserves access to existing Course.fee field."""
    image_url = serializers.SerializerMethodField()
    category_label = serializers.SerializerMethodField()
    enrolled_count = serializers.IntegerField(source="enrollments.count", read_only=True)
    target_audience = serializers.SerializerMethodField()
    topics = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = (
            "id", "name", "description", "duration", "fee", "image",
            "image_url", "category", "category_label", "target_audience", "topics", "is_active", "is_public", "created_at",
            "enrolled_count",
        )
        read_only_fields = fields

    def get_category_label(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("category_label") or obj.get_category_display()

    def get_target_audience(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("target_audience", "")

    def get_topics(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.name, {})
        return meta.get("topics", [])

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url


class AdminCourseWriteSerializer(serializers.ModelSerializer):
    """Writable serializer for authorized admin course creation and updates.
    Enforces validation on name, fee, category, and uploaded course images."""
    fee = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        required=False,
        allow_null=True,
        min_value=0,
    )
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Course
        fields = (
            "id",
            "name",
            "description",
            "duration",
            "fee",
            "image",
            "category",
            "is_active",
            "is_public",
        )

    def validate_name(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Course name cannot be blank.")
        if len(val) < 3:
            raise serializers.ValidationError("Course name must be at least 3 characters.")
        return val

    def validate_description(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Course description cannot be blank.")
        return val

    def validate_duration(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Course duration cannot be blank.")
        return val

    def validate_title(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Title cannot be blank.")
        if len(val) < 2:
            raise serializers.ValidationError("Title must be at least 2 characters.")
        return val

    def validate_image(self, value):
        if value:
            max_size = 5 * 1024 * 1024
            if value.size > max_size:
                raise serializers.ValidationError("Image file size must not exceed 5 MB.")
            import os
            ext = os.path.splitext(value.name)[1].lower()
            if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
                raise serializers.ValidationError("Image must be a valid file (.jpg, .jpeg, .png, or .webp).")
        return value


class StudentProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentProfile
        fields = ("id", "full_name", "email", "phone")
        read_only_fields = ("id", "email")

    def validate_full_name(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Full name cannot be blank.")
        if len(val) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return val

    def validate_phone(self, value):
        import re
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Phone number cannot be blank.")
        if not re.match(r"^\+?[0-9\s()-]{7,15}$", val):
            raise serializers.ValidationError("Enter a valid phone number (7 to 15 digits).")
        return val


class CourseEnrollmentSerializer(serializers.ModelSerializer):
    """Student-safe enrollment serializer. Admin remarks are never exposed to students/public."""
    course_name = serializers.CharField(source="course.name", read_only=True)
    course_category = serializers.CharField(source="course.get_category_display", read_only=True)
    course_duration = serializers.CharField(source="course.duration", read_only=True)
    course_description = serializers.CharField(source="course.description", read_only=True)
    category_label = serializers.SerializerMethodField()
    target_audience = serializers.SerializerMethodField()
    topics = serializers.SerializerMethodField()

    class Meta:
        model = CourseEnrollment
        fields = (
            "id", "course", "course_name", "course_category", "category_label",
            "course_duration", "course_description", "target_audience", "topics",
            "enrolled_at", "status",
        )
        read_only_fields = fields

    def get_category_label(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.course.name, {})
        return meta.get("category_label") or obj.course.get_category_display()

    def get_target_audience(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.course.name, {})
        return meta.get("target_audience", "")

    def get_topics(self, obj):
        meta = OFFICIAL_COURSE_METADATA.get(obj.course.name, {})
        return meta.get("topics", [])


class StudentRegistrationSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=150)
    phone = serializers.CharField(max_length=15)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        form = StudentRegistrationForm(data=attrs)
        if not form.is_valid():
            errors = {field: list(messages) for field, messages in form.errors.items()}
            raise serializers.ValidationError(errors)
        self._registration_form = form
        return attrs

    def create(self, validated_data):
        return self._registration_form.save()


class StudentLoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)


class EnrollmentCreateSerializer(serializers.Serializer):
    course = serializers.PrimaryKeyRelatedField(
        queryset=Course.objects.filter(is_active=True)
    )


import re
import os

YOUTUBE_REGEX = re.compile(
    r"^(?:https?://)?(?:www\.)?(?:youtube\.com/(?:watch\?v=|embed/|v/|shorts/)|youtu\.be/)([\w-]{11})"
)


def extract_youtube_id(url):
    if not url:
        return None
    match = YOUTUBE_REGEX.search(url.strip())
    return match.group(1) if match else None


def format_bytes(size):
    if not size:
        return None
    for unit in ["B", "KB", "MB", "GB"]:
        if size < 1024.0:
            return f"{size:.1f} {unit}"
        size /= 1024.0
    return f"{size:.1f} TB"


class AdminCourseMaterialSerializer(serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True)
    file_name = serializers.SerializerMethodField()
    file_size_formatted = serializers.SerializerMethodField()
    youtube_id = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = CourseMaterial
        fields = (
            "id",
            "course",
            "course_name",
            "title",
            "description",
            "material_type",
            "file",
            "file_name",
            "file_size",
            "file_size_formatted",
            "mime_type",
            "youtube_url",
            "youtube_id",
            "download_url",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_file_name(self, obj):
        return os.path.basename(obj.file.name) if obj.file else None

    def get_file_size_formatted(self, obj):
        return format_bytes(obj.file_size)

    def get_youtube_id(self, obj):
        return extract_youtube_id(obj.youtube_url)

    def get_download_url(self, obj):
        if not obj.file:
            return None
        return f"/api/materials/{obj.id}/download/"


# =============================================================================
# Module 8: CMS Serializers
# =============================================================================

class PageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Page
        fields = ("id", "title", "slug", "content", "seo_title", "seo_description", "is_published", "created_at", "updated_at")


class BannerSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    image = serializers.FileField(required=False)

    class Meta:
        model = Banner
        fields = ("id", "title", "description", "image", "image_url", "link_url", "display_order", "is_published", "created_at")

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url

    def validate_image(self, value):
        if not value:
            return value
        max_size = 5 * 1024 * 1024
        if value.size > max_size:
            raise serializers.ValidationError("Banner image size must not exceed 5 MB.")
        ext = os.path.splitext(value.name)[1].lower() if value.name else ""
        if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
            raise serializers.ValidationError("Only .jpg, .jpeg, .png, and .webp images are allowed.")
        return value


class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ("id", "question", "answer", "category", "display_order", "is_published", "created_at")


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = ("id", "title", "content", "badge_label", "is_published", "published_date", "created_at")


# =============================================================================
# Module 9: Online Learning Serializers
# =============================================================================

class CourseRequiredActiveMixin:
    """Enforces an active Course association on admin learning content writes while preserving legacy reads."""

    def validate_course(self, value):
        if value is None:
            raise serializers.ValidationError("A valid active course must be selected.")
        if not value.is_active:
            raise serializers.ValidationError("Cannot associate learning content with an inactive course.")
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.context.get("require_active_course"):
            if self.instance is None and attrs.get("course") is None:
                raise serializers.ValidationError({"course": "A valid active course is required."})
            if "course" in attrs and attrs["course"] is None:
                raise serializers.ValidationError({"course": "A valid active course is required."})
        return attrs


class GrammarLessonSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = GrammarLesson
        fields = ("id", "course", "course_name", "title", "topic", "difficulty", "explanation", "examples", "exercises", "is_published", "created_at")


class VocabularyWordSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = VocabularyWord
        fields = ("id", "course", "course_name", "word", "topic", "difficulty", "part_of_speech", "pronunciation", "definition", "example_sentences", "practice_questions", "is_published", "created_at")


class ReadingComprehensionSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = ReadingComprehension
        fields = ("id", "course", "course_name", "title", "passage", "difficulty", "questions", "is_published", "created_at")


class ListeningComprehensionSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    audio_url = serializers.SerializerMethodField()
    audio_file = serializers.FileField(required=False)

    class Meta:
        model = ListeningComprehension
        fields = ("id", "course", "course_name", "title", "description", "audio_file", "audio_url", "duration_seconds", "difficulty", "questions", "is_published", "created_at")

    def get_audio_url(self, obj):
        if not obj.audio_file:
            return None
        return f"/api/learning/listening/{obj.id}/audio/"

    def validate_audio_file(self, value):
        if not value:
            return value
        max_size = 25 * 1024 * 1024  # 25 MB
        if value.size > max_size:
            raise serializers.ValidationError("Audio file size must not exceed 25 MB.")
        ext = os.path.splitext(value.name)[1].lower() if value.name else ""
        if ext not in [".mp3", ".wav", ".aac", ".ogg", ".m4a"]:
            raise serializers.ValidationError("Invalid audio format. Allowed: .mp3, .wav, .aac, .ogg, .m4a")
        return value


class AssessmentQuizListSerializer(serializers.ModelSerializer):
    """Safe read-only serializer for student quiz listing.
    Excludes questions to prevent quiz answer-key and explanation exposure."""
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = AssessmentQuiz
        fields = (
            "id",
            "course",
            "course_name",
            "title",
            "description",
            "category",
            "difficulty",
            "time_limit_minutes",
            "pass_percentage",
            "question_count",
        )
        read_only_fields = fields

    def get_question_count(self, obj):
        return len(obj.questions) if isinstance(obj.questions, list) else 0


class AssessmentQuizSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = AssessmentQuiz
        fields = ("id", "course", "course_name", "title", "description", "category", "difficulty", "time_limit_minutes", "pass_percentage", "questions", "question_count", "is_published", "created_at")

    def get_question_count(self, obj):
        return len(obj.questions) if isinstance(obj.questions, list) else 0


class StudentLearningProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentLearningProgress
        fields = ("id", "activity_type", "activity_id", "score", "completed_at")
        read_only_fields = ("id", "completed_at")


def compute_quiz_attempt_summary(attempt):
    """Compute combined MCQ + written-answer scores and evaluation status for a StudentQuizAttempt."""
    from decimal import Decimal

    auto_score = Decimal(str(attempt.auto_graded_score or 0))
    total_auto = Decimal(str(attempt.total_auto_marks or 0))
    written_dict = attempt.written_answers if isinstance(attempt.written_answers, dict) else {}

    written_score = Decimal("0.00")
    total_written = Decimal("0.00")
    for w in written_dict.values():
        if not isinstance(w, dict):
            continue
        total_written += Decimal(str(w.get("max_marks") or 0))
        if w.get("marks_awarded") is not None:
            written_score += Decimal(str(w.get("marks_awarded")))

    total_score = auto_score + written_score
    total_marks = total_auto + total_written
    percentage = round(float(total_score / total_marks * 100), 1) if total_marks > 0 else 0.0

    return {
        "score": float(total_score),
        "total_marks": float(total_marks),
        "auto_graded_score": float(auto_score),
        "total_auto_marks": float(total_auto),
        "written_score": float(written_score),
        "total_written_marks": float(total_written),
        "percentage": percentage,
        "evaluation_status": "evaluated" if attempt.is_fully_evaluated else "pending",
        "has_written_answers": len(written_dict) > 0,
    }


class StudentQuizAttemptSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source="quiz.title", read_only=True)
    course = serializers.IntegerField(source="quiz.course_id", read_only=True, default=None)
    course_name = serializers.CharField(source="quiz.course.name", read_only=True, default=None)
    pass_percentage = serializers.IntegerField(source="quiz.pass_percentage", read_only=True)
    score = serializers.SerializerMethodField()
    total_marks = serializers.SerializerMethodField()
    written_score = serializers.SerializerMethodField()
    total_written_marks = serializers.SerializerMethodField()
    percentage = serializers.SerializerMethodField()
    evaluation_status = serializers.SerializerMethodField()
    has_written_answers = serializers.SerializerMethodField()

    class Meta:
        model = StudentQuizAttempt
        fields = (
            "id",
            "quiz",
            "quiz_title",
            "course",
            "course_name",
            "answers",
            "auto_graded_score",
            "total_auto_marks",
            "written_score",
            "total_written_marks",
            "score",
            "total_marks",
            "percentage",
            "written_answers",
            "is_fully_evaluated",
            "evaluation_status",
            "has_written_answers",
            "passed",
            "pass_percentage",
            "submitted_at",
        )
        read_only_fields = (
            "id",
            "auto_graded_score",
            "total_auto_marks",
            "is_fully_evaluated",
            "passed",
            "submitted_at",
        )

    def _summary(self, obj):
        cache = getattr(obj, "_cached_summary", None)
        if cache is None:
            cache = compute_quiz_attempt_summary(obj)
            obj._cached_summary = cache
        return cache

    def get_score(self, obj):
        return self._summary(obj)["score"]

    def get_total_marks(self, obj):
        return self._summary(obj)["total_marks"]

    def get_written_score(self, obj):
        return self._summary(obj)["written_score"]

    def get_total_written_marks(self, obj):
        return self._summary(obj)["total_written_marks"]

    def get_percentage(self, obj):
        return self._summary(obj)["percentage"]

    def get_evaluation_status(self, obj):
        return self._summary(obj)["evaluation_status"]

    def get_has_written_answers(self, obj):
        return self._summary(obj)["has_written_answers"]




class AdminCourseMaterialWriteSerializer(serializers.ModelSerializer):
    file = serializers.FileField(required=False, allow_null=True)
    youtube_url = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = CourseMaterial
        fields = (
            "id",
            "course",
            "title",
            "description",
            "material_type",
            "file",
            "youtube_url",
        )

    def validate_title(self, value):
        val = value.strip()
        if not val:
            raise serializers.ValidationError("Title cannot be blank.")
        return val

    def validate_youtube_url(self, value):
        if value:
            val = value.strip()
            yt_id = extract_youtube_id(val)
            if not yt_id:
                raise serializers.ValidationError("Enter a valid YouTube video URL (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).")
            return val
        return ""

    def validate(self, attrs):
        mtype = attrs.get("material_type") or getattr(self.instance, "material_type", None)
        file = attrs.get("file")
        youtube_url = attrs.get("youtube_url")

        if mtype == CourseMaterial.MaterialType.YOUTUBE:
            # YouTube material requires youtube_url and forbids file
            final_yt = youtube_url if youtube_url is not None else getattr(self.instance, "youtube_url", "")
            if not final_yt or not extract_youtube_id(final_yt):
                raise serializers.ValidationError({"youtube_url": "A valid YouTube URL is required for YouTube materials."})
            if file:
                raise serializers.ValidationError({"file": "File upload is not applicable for YouTube materials."})
            attrs["file"] = None

        elif mtype in (
            CourseMaterial.MaterialType.DOCUMENT,
            CourseMaterial.MaterialType.ARCHIVE,
            CourseMaterial.MaterialType.VIDEO,
        ):
            # If creating, file is required
            if not self.instance and not file:
                raise serializers.ValidationError({"file": f"A file is required for {mtype} materials."})

            if file:
                ext = os.path.splitext(file.name)[1].lower()
                size = file.size
                content_type = getattr(file, "content_type", "").lower()

                if mtype == CourseMaterial.MaterialType.DOCUMENT:
                    max_size = 25 * 1024 * 1024  # 25 MB
                    if ext != ".pdf":
                        raise serializers.ValidationError({"file": "Document materials must be a PDF file (.pdf)."})
                    if size > max_size:
                        raise serializers.ValidationError({"file": "PDF document size must not exceed 25 MB."})
                    attrs["mime_type"] = "application/pdf"

                elif mtype == CourseMaterial.MaterialType.ARCHIVE:
                    max_size = 50 * 1024 * 1024  # 50 MB
                    if ext != ".zip":
                        raise serializers.ValidationError({"file": "Resource bundle materials must be a ZIP archive (.zip)."})
                    if size > max_size:
                        raise serializers.ValidationError({"file": "ZIP archive size must not exceed 50 MB."})
                    attrs["mime_type"] = "application/zip"

                elif mtype == CourseMaterial.MaterialType.VIDEO:
                    max_size = 100 * 1024 * 1024  # 100 MB
                    if ext not in [".mp4", ".webm"]:
                        raise serializers.ValidationError({"file": "Lesson video materials must be an MP4 or WebM video (.mp4, .webm)."})
                    if size > max_size:
                        raise serializers.ValidationError({"file": "Video file size must not exceed 100 MB."})
                    attrs["mime_type"] = "video/webm" if ext == ".webm" else "video/mp4"

                attrs["file_size"] = size
            # Clear youtube_url for file materials
            attrs["youtube_url"] = None

        return attrs


class StudentCourseMaterialSerializer(serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True)
    file_name = serializers.SerializerMethodField()
    file_size_formatted = serializers.SerializerMethodField()
    youtube_id = serializers.SerializerMethodField()
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = CourseMaterial
        fields = (
            "id",
            "course",
            "course_name",
            "title",
            "description",
            "material_type",
            "file_name",
            "file_size",
            "file_size_formatted",
            "mime_type",
            "youtube_url",
            "youtube_id",
            "download_url",
            "created_at",
        )
        read_only_fields = fields

    def get_file_name(self, obj):
        return os.path.basename(obj.file.name) if obj.file else None

    def get_file_size_formatted(self, obj):
        return format_bytes(obj.file_size)

    def get_youtube_id(self, obj):
        return extract_youtube_id(obj.youtube_url)

    def get_download_url(self, obj):
        if not obj.file:
            return None
        return f"/api/materials/{obj.id}/download/"


# =============================================================================
# Module 8: CMS Serializers
# =============================================================================

class PageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Page
        fields = ("id", "title", "slug", "content", "seo_title", "seo_description", "is_published", "created_at", "updated_at")


class BannerSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    image = serializers.FileField(required=False)

    class Meta:
        model = Banner
        fields = ("id", "title", "description", "image", "image_url", "link_url", "display_order", "is_published", "created_at")

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url

    def validate_image(self, value):
        if not value:
            return value
        max_size = 5 * 1024 * 1024
        if value.size > max_size:
            raise serializers.ValidationError("Banner image size must not exceed 5 MB.")
        ext = os.path.splitext(value.name)[1].lower() if value.name else ""
        if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
            raise serializers.ValidationError("Only .jpg, .jpeg, .png, and .webp images are allowed.")
        return value


class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ("id", "question", "answer", "category", "display_order", "is_published", "created_at")


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = ("id", "title", "content", "badge_label", "is_published", "published_date", "created_at")


# =============================================================================
# Module 9: Online Learning Serializers
# =============================================================================

class CourseRequiredActiveMixin:
    """Enforces an active Course association on admin learning content writes while preserving legacy reads."""

    def validate_course(self, value):
        if value is None:
            raise serializers.ValidationError("A valid active course must be selected.")
        if not value.is_active:
            raise serializers.ValidationError("Cannot associate learning content with an inactive course.")
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.context.get("require_active_course"):
            if self.instance is None and attrs.get("course") is None:
                raise serializers.ValidationError({"course": "A valid active course is required."})
            if "course" in attrs and attrs["course"] is None:
                raise serializers.ValidationError({"course": "A valid active course is required."})
        return attrs


class GrammarLessonSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = GrammarLesson
        fields = ("id", "course", "course_name", "title", "topic", "difficulty", "explanation", "examples", "exercises", "is_published", "created_at")


class VocabularyWordSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = VocabularyWord
        fields = ("id", "course", "course_name", "word", "topic", "difficulty", "part_of_speech", "pronunciation", "definition", "example_sentences", "practice_questions", "is_published", "created_at")


class ReadingComprehensionSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)

    class Meta:
        model = ReadingComprehension
        fields = ("id", "course", "course_name", "title", "passage", "difficulty", "questions", "is_published", "created_at")


class ListeningComprehensionSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    audio_url = serializers.SerializerMethodField()
    audio_file = serializers.FileField(required=False)

    class Meta:
        model = ListeningComprehension
        fields = ("id", "course", "course_name", "title", "description", "audio_file", "audio_url", "duration_seconds", "difficulty", "questions", "is_published", "created_at")

    def get_audio_url(self, obj):
        if not obj.audio_file:
            return None
        return f"/api/learning/listening/{obj.id}/audio/"

    def validate_audio_file(self, value):
        if not value:
            return value
        max_size = 25 * 1024 * 1024  # 25 MB
        if value.size > max_size:
            raise serializers.ValidationError("Audio file size must not exceed 25 MB.")
        ext = os.path.splitext(value.name)[1].lower() if value.name else ""
        if ext not in [".mp3", ".wav", ".aac", ".ogg", ".m4a"]:
            raise serializers.ValidationError("Invalid audio format. Allowed: .mp3, .wav, .aac, .ogg, .m4a")
        return value


class AssessmentQuizListSerializer(serializers.ModelSerializer):
    """Safe read-only serializer for student quiz listing.
    Excludes questions to prevent quiz answer-key and explanation exposure."""
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = AssessmentQuiz
        fields = (
            "id",
            "course",
            "course_name",
            "title",
            "description",
            "category",
            "difficulty",
            "time_limit_minutes",
            "pass_percentage",
            "question_count",
        )
        read_only_fields = fields

    def get_question_count(self, obj):
        return len(obj.questions) if isinstance(obj.questions, list) else 0


class AssessmentQuizSerializer(CourseRequiredActiveMixin, serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True, default=None)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = AssessmentQuiz
        fields = ("id", "course", "course_name", "title", "description", "category", "difficulty", "time_limit_minutes", "pass_percentage", "questions", "question_count", "is_published", "created_at")

    def get_question_count(self, obj):
        return len(obj.questions) if isinstance(obj.questions, list) else 0


class StudentLearningProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentLearningProgress
        fields = ("id", "activity_type", "activity_id", "score", "completed_at")
        read_only_fields = ("id", "completed_at")


def compute_quiz_attempt_summary(attempt):
    """Compute combined MCQ + written-answer scores and evaluation status for a StudentQuizAttempt."""
    from decimal import Decimal

    auto_score = Decimal(str(attempt.auto_graded_score or 0))
    total_auto = Decimal(str(attempt.total_auto_marks or 0))
    written_dict = attempt.written_answers if isinstance(attempt.written_answers, dict) else {}

    written_score = Decimal("0.00")
    total_written = Decimal("0.00")
    for w in written_dict.values():
        if not isinstance(w, dict):
            continue
        total_written += Decimal(str(w.get("max_marks") or 0))
        if w.get("marks_awarded") is not None:
            written_score += Decimal(str(w.get("marks_awarded")))

    total_score = auto_score + written_score
    total_marks = total_auto + total_written
    percentage = round(float(total_score / total_marks * 100), 1) if total_marks > 0 else 0.0

    return {
        "score": float(total_score),
        "total_marks": float(total_marks),
        "auto_graded_score": float(auto_score),
        "total_auto_marks": float(total_auto),
        "written_score": float(written_score),
        "total_written_marks": float(total_written),
        "percentage": percentage,
        "evaluation_status": "evaluated" if attempt.is_fully_evaluated else "pending",
        "has_written_answers": len(written_dict) > 0,
    }


class StudentQuizAttemptSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source="quiz.title", read_only=True)
    course = serializers.IntegerField(source="quiz.course_id", read_only=True, default=None)
    course_name = serializers.CharField(source="quiz.course.name", read_only=True, default=None)
    pass_percentage = serializers.IntegerField(source="quiz.pass_percentage", read_only=True)
    score = serializers.SerializerMethodField()
    total_marks = serializers.SerializerMethodField()
    written_score = serializers.SerializerMethodField()
    total_written_marks = serializers.SerializerMethodField()
    percentage = serializers.SerializerMethodField()
    evaluation_status = serializers.SerializerMethodField()
    has_written_answers = serializers.SerializerMethodField()

    class Meta:
        model = StudentQuizAttempt
        fields = (
            "id",
            "quiz",
            "quiz_title",
            "course",
            "course_name",
            "answers",
            "auto_graded_score",
            "total_auto_marks",
            "written_score",
            "total_written_marks",
            "score",
            "total_marks",
            "percentage",
            "written_answers",
            "is_fully_evaluated",
            "evaluation_status",
            "has_written_answers",
            "passed",
            "pass_percentage",
            "submitted_at",
        )
        read_only_fields = (
            "id",
            "auto_graded_score",
            "total_auto_marks",
            "is_fully_evaluated",
            "passed",
            "submitted_at",
        )

    def _summary(self, obj):
        cache = getattr(obj, "_cached_summary", None)
        if cache is None:
            cache = compute_quiz_attempt_summary(obj)
            obj._cached_summary = cache
        return cache

    def get_score(self, obj):
        return self._summary(obj)["score"]

    def get_total_marks(self, obj):
        return self._summary(obj)["total_marks"]

    def get_written_score(self, obj):
        return self._summary(obj)["written_score"]

    def get_total_written_marks(self, obj):
        return self._summary(obj)["total_written_marks"]

    def get_percentage(self, obj):
        return self._summary(obj)["percentage"]

    def get_evaluation_status(self, obj):
        return self._summary(obj)["evaluation_status"]

    def get_has_written_answers(self, obj):
        return self._summary(obj)["has_written_answers"]



