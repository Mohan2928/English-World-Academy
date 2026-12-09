from django.http import HttpResponseNotFound, HttpResponseServerError, JsonResponse
from django.shortcuts import render


def custom_page_not_found(request, exception=None):
    """
    Production 404 handler.
    Returns a clean JSON response for API endpoints (/api/...),
    and renders a branded 404 template for web pages.
    Never exposes internal system details or stack traces.
    """
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"detail": "Resource or endpoint not found.", "status": 404},
            status=404,
        )
    try:
        return render(request, "404.html", status=404)
    except Exception:
        return HttpResponseNotFound("Page Not Found", content_type="text/plain")


def custom_server_error(request):
    """
    Production 500 handler.
    Returns a clean JSON response for API endpoints (/api/...),
    and renders a branded 500 template for web pages.
    Never exposes internal exceptions, paths, or database errors.
    """
    if request.path.startswith("/api/"):
        return JsonResponse(
            {"detail": "An internal server error occurred. Please try again later.", "status": 500},
            status=500,
        )
    try:
        return render(request, "500.html", status=500)
    except Exception:
        return HttpResponseServerError("Internal Server Error", content_type="text/plain")
