from django.urls import path

from . import api_views
from . import api_admin_views
from . import api_learning_views
from . import api_reports_views

urlpatterns = [
    path("health/", api_views.HealthCheckAPIView.as_view(), name="api_health"),
    path("assistant/chat/", api_views.AcademyAssistantChatAPIView.as_view(), name="api_assistant_chat"),
    path("csrf/", api_views.csrf_cookie, name="api_csrf"),
    path("auth/status/", api_views.AuthSessionStatusAPIView.as_view(), name="api_auth_status"),
    path("courses/", api_views.CourseListAPIView.as_view(), name="api_courses"),
    path("courses/<int:pk>/", api_views.CourseDetailAPIView.as_view(), name="api_course_detail"),
    path("contact/", api_views.ContactCreateAPIView.as_view(), name="api_contact"),
    path("reviews/", api_views.ReviewListAPIView.as_view(), name="api_reviews"),
    path("reviews/submit/", api_views.ReviewCreateAPIView.as_view(), name="api_review_create"),
    path("gallery/", api_views.GalleryListAPIView.as_view(), name="api_gallery"),
    path("students/register/", api_views.StudentRegistrationAPIView.as_view(), name="api_student_register"),
    path("students/login/", api_views.StudentLoginAPIView.as_view(), name="api_student_login"),
    path("students/logout/", api_views.StudentLogoutAPIView.as_view(), name="api_student_logout"),
    path("students/me/", api_views.CurrentStudentAPIView.as_view(), name="api_student_me"),
    path("students/password-status/", api_views.StudentPasswordStatusAPIView.as_view(), name="api_student_password_status"),
    path("students/change-password/", api_views.StudentChangePasswordAPIView.as_view(), name="api_student_change_password"),
    path("students/accept-terms/", api_views.StudentAcceptTermsAPIView.as_view(), name="api_student_accept_terms"),
    path("students/enrollments/", api_views.StudentEnrollmentListAPIView.as_view(), name="api_student_enrollments"),
    path("students/courses/<int:course_id>/materials/", api_views.StudentCourseMaterialListAPIView.as_view(), name="api_student_course_materials"),
    path("courses/<int:pk>/enroll/", api_views.StudentEnrollmentCreateAPIView.as_view(), name="api_course_enroll"),
    path("materials/<int:pk>/download/", api_views.CourseMaterialDownloadAPIView.as_view(), name="api_material_download"),

    # Admin Management APIs (Protected by IsAcademyAdmin)
    path("admin/login/", api_admin_views.AdminLoginAPIView.as_view(), name="api_admin_login"),
    path("admin/password-reset/", api_admin_views.AdminPasswordResetRequestAPIView.as_view(), name="api_admin_password_reset"),
    path("admin/password-reset/confirm/", api_admin_views.AdminPasswordResetConfirmAPIView.as_view(), name="api_admin_password_reset_confirm"),
    path("admin/logout/", api_admin_views.AdminLogoutAPIView.as_view(), name="api_admin_logout"),
    path("admin/me/", api_admin_views.AdminMeAPIView.as_view(), name="api_admin_me"),
    path("admin/stats/", api_admin_views.AdminStatsAPIView.as_view(), name="api_admin_stats"),
    path("admin/audit-logs/", api_admin_views.AdminAuditLogListAPIView.as_view(), name="api_admin_audit_logs"),
    path("admin/courses/", api_admin_views.AdminCourseListAPIView.as_view(), name="api_admin_courses"),
    path("admin/courses/<int:pk>/", api_admin_views.AdminCourseDetailAPIView.as_view(), name="api_admin_course_detail"),
    path("admin/courses/<int:course_id>/materials/", api_admin_views.AdminCourseMaterialListCreateAPIView.as_view(), name="api_admin_course_materials"),
    path("admin/materials/", api_admin_views.AdminCourseMaterialListCreateAPIView.as_view(), name="api_admin_materials_list_create"),
    path("admin/materials/<int:pk>/", api_admin_views.AdminCourseMaterialDetailAPIView.as_view(), name="api_admin_material_detail"),
    path("admin/students/", api_admin_views.AdminStudentListAPIView.as_view(), name="api_admin_students"),
    path("admin/students/<int:pk>/", api_admin_views.AdminStudentDetailAPIView.as_view(), name="api_admin_student_detail"),
    path("admin/students/<int:pk>/reset-password/", api_admin_views.AdminStudentPasswordResetAPIView.as_view(), name="api_admin_student_reset_password"),
    path("admin/enrollments/", api_admin_views.AdminEnrollmentListAPIView.as_view(), name="api_admin_enrollments"),
    path("admin/enrollments/<int:pk>/", api_admin_views.AdminEnrollmentDetailAPIView.as_view(), name="api_admin_enrollment_detail"),
    path("admin/enquiries/", api_admin_views.AdminContactListAPIView.as_view(), name="api_admin_enquiries"),
    path("admin/enquiries/<int:pk>/", api_admin_views.AdminContactDetailAPIView.as_view(), name="api_admin_enquiry_detail"),
    path("admin/reviews/", api_admin_views.AdminReviewListAPIView.as_view(), name="api_admin_reviews"),
    path("admin/reviews/<int:pk>/", api_admin_views.AdminReviewDetailAPIView.as_view(), name="api_admin_review_detail"),
    path("admin/gallery/", api_admin_views.AdminGalleryListCreateAPIView.as_view(), name="api_admin_gallery"),
    path("admin/gallery/<int:pk>/", api_admin_views.AdminGalleryDetailAPIView.as_view(), name="api_admin_gallery_detail"),

    # Public CMS Endpoints
    path("pages/<slug:slug>/", api_views.PublicPageDetailAPIView.as_view(), name="api_public_page_detail"),
    path("banners/", api_views.PublicBannerListAPIView.as_view(), name="api_public_banners"),
    path("faqs/", api_views.PublicFAQListAPIView.as_view(), name="api_public_faqs"),
    path("announcements/", api_views.PublicAnnouncementListAPIView.as_view(), name="api_public_announcements"),

    # Admin CMS Management APIs (Protected by IsAcademyAdmin)
    path("admin/pages/", api_admin_views.AdminPageListCreateAPIView.as_view(), name="api_admin_pages"),
    path("admin/pages/<int:pk>/", api_admin_views.AdminPageDetailAPIView.as_view(), name="api_admin_page_detail"),
    path("admin/banners/", api_admin_views.AdminBannerListCreateAPIView.as_view(), name="api_admin_banners"),
    path("admin/banners/<int:pk>/", api_admin_views.AdminBannerDetailAPIView.as_view(), name="api_admin_banner_detail"),
    path("admin/faqs/", api_admin_views.AdminFAQListCreateAPIView.as_view(), name="api_admin_faqs"),
    path("admin/faqs/<int:pk>/", api_admin_views.AdminFAQDetailAPIView.as_view(), name="api_admin_faq_detail"),
    path("admin/announcements/", api_admin_views.AdminAnnouncementListCreateAPIView.as_view(), name="api_admin_announcements"),
    path("admin/announcements/<int:pk>/", api_admin_views.AdminAnnouncementDetailAPIView.as_view(), name="api_admin_announcement_detail"),

    # =========================================================================
    # Module 9: Student Online English Learning APIs
    # =========================================================================
    path("learning/grammar/", api_learning_views.StudentGrammarLessonListAPIView.as_view(), name="api_learning_grammar_list"),
    path("learning/grammar/<int:pk>/", api_learning_views.StudentGrammarLessonDetailAPIView.as_view(), name="api_learning_grammar_detail"),
    path("learning/vocabulary/", api_learning_views.StudentVocabularyWordListAPIView.as_view(), name="api_learning_vocabulary_list"),
    path("learning/reading/", api_learning_views.StudentReadingComprehensionListAPIView.as_view(), name="api_learning_reading_list"),
    path("learning/reading/<int:pk>/", api_learning_views.StudentReadingComprehensionDetailAPIView.as_view(), name="api_learning_reading_detail"),
    path("learning/listening/", api_learning_views.StudentListeningComprehensionListAPIView.as_view(), name="api_learning_listening_list"),
    path("learning/listening/<int:pk>/audio/", api_learning_views.StudentListeningAudioStreamAPIView.as_view(), name="api_learning_listening_audio"),
    path("learning/quizzes/", api_learning_views.StudentAssessmentQuizListAPIView.as_view(), name="api_learning_quiz_list"),
    path("learning/quizzes/<int:pk>/", api_learning_views.StudentAssessmentQuizDetailAPIView.as_view(), name="api_learning_quiz_detail"),
    path("learning/quizzes/<int:pk>/submit/", api_learning_views.StudentQuizSubmitAPIView.as_view(), name="api_learning_quiz_submit"),
    path("learning/progress/", api_learning_views.StudentProgressAPIView.as_view(), name="api_learning_progress"),

    # =========================================================================
    # Module 9: Admin Learning Content Management APIs
    # =========================================================================
    path("admin/learning/grammar/", api_learning_views.AdminGrammarLessonListCreateAPIView.as_view(), name="api_admin_learning_grammar"),
    path("admin/learning/grammar/<int:pk>/", api_learning_views.AdminGrammarLessonDetailAPIView.as_view(), name="api_admin_learning_grammar_detail"),
    path("admin/learning/vocabulary/", api_learning_views.AdminVocabularyWordListCreateAPIView.as_view(), name="api_admin_learning_vocabulary"),
    path("admin/learning/vocabulary/<int:pk>/", api_learning_views.AdminVocabularyWordDetailAPIView.as_view(), name="api_admin_learning_vocabulary_detail"),
    path("admin/learning/reading/", api_learning_views.AdminReadingComprehensionListCreateAPIView.as_view(), name="api_admin_learning_reading"),
    path("admin/learning/reading/<int:pk>/", api_learning_views.AdminReadingComprehensionDetailAPIView.as_view(), name="api_admin_learning_reading_detail"),
    path("admin/learning/listening/", api_learning_views.AdminListeningComprehensionListCreateAPIView.as_view(), name="api_admin_learning_listening"),
    path("admin/learning/listening/<int:pk>/", api_learning_views.AdminListeningComprehensionDetailAPIView.as_view(), name="api_admin_learning_listening_detail"),
    path("admin/learning/quizzes/", api_learning_views.AdminAssessmentQuizListCreateAPIView.as_view(), name="api_admin_learning_quizzes"),
    path("admin/learning/quizzes/<int:pk>/", api_learning_views.AdminAssessmentQuizDetailAPIView.as_view(), name="api_admin_learning_quiz_detail"),
    path("admin/learning/quiz-attempts/", api_learning_views.AdminStudentQuizAttemptsListAPIView.as_view(), name="api_admin_learning_quiz_attempts"),
    path("admin/learning/quiz-attempts/<int:pk>/evaluate/", api_learning_views.AdminQuizAttemptEvaluateAPIView.as_view(), name="api_admin_learning_quiz_attempt_evaluate"),

    # =========================================================================
    # Module 10: Admin Reports & Analytics APIs
    # =========================================================================
    path("admin/reports/overview/", api_reports_views.AdminReportsOverviewAPIView.as_view(), name="api_admin_reports_overview"),
    path("admin/reports/students/", api_reports_views.AdminReportsStudentsAPIView.as_view(), name="api_admin_reports_students"),
    path("admin/reports/courses/", api_reports_views.AdminReportsCoursesAPIView.as_view(), name="api_admin_reports_courses"),
    path("admin/reports/learning/", api_reports_views.AdminReportsLearningAPIView.as_view(), name="api_admin_reports_learning"),
    path("admin/reports/enquiries-reviews/", api_reports_views.AdminReportsEnquiriesReviewsAPIView.as_view(), name="api_admin_reports_enquiries_reviews"),
    path("admin/reports/export/", api_reports_views.AdminReportsExportAPIView.as_view(), name="api_admin_reports_export"),
]
