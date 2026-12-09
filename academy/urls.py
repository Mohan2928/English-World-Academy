
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

# English World Academy admin branding
admin.site.site_header = "English World Academy"
admin.site.site_title = "Academy Admin Portal"
admin.site.index_title = "Management Dashboard"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("website.urls")),
]

# Custom production error handlers
handler404 = "academy.error_views.custom_page_not_found"
handler500 = "academy.error_views.custom_server_error"

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT,
    )
