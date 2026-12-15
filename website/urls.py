from django.urls import include, path

# Only the REST API is served by Django now. Page routing (/, /about,
# /courses, ...) belongs to the React SPA; legacy server-rendered page
# routes were removed because they duplicated the React site.
urlpatterns = [
    path("api/", include("website.api_urls")),
]
