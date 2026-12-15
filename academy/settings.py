"""
Django settings for English World Academy.

Secrets and environment-specific values are loaded from environment variables.
For local development, copy .env.example to .env. Never commit .env.
"""
import os
import sys
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


# DEBUG defaults to False (production-safe). Local development explicitly
# opts in via DJANGO_DEBUG=true/1/yes/on in .env; production must not set it.
DEBUG = env_bool("DJANGO_DEBUG", False)
_development_secret = "django-insecure-local-development-only-change-before-deployment"
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", _development_secret)
_insecure_secrets = {
    _development_secret,
    "PASTE_GENERATED_KEY_HERE",
    "change-me-to-a-long-random-secret",
    "secret",
}
if not DEBUG and "test" not in sys.argv and (not os.getenv("DJANGO_SECRET_KEY") or SECRET_KEY in _insecure_secrets or len(SECRET_KEY) < 32):
    raise ImproperlyConfigured(
        "Set a unique, high-entropy DJANGO_SECRET_KEY (at least 32 characters) in the production environment before deployment."
    )

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

_dev_csrf_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://localhost:5173",
    "https://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "https://localhost:5174",
    "https://127.0.0.1:5174",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://localhost:4173",
    "https://127.0.0.1:4173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
] if DEBUG else []

_env_csrf = env_list("DJANGO_CSRF_TRUSTED_ORIGINS", "")
CSRF_TRUSTED_ORIGINS = list(dict.fromkeys(_dev_csrf_origins + _env_csrf))

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "website",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "academy.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [
            BASE_DIR / "academy" / "templates",
        ],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "academy.wsgi.application"
ASGI_APPLICATION = "academy.asgi.application"

# PostgreSQL is the configured application database; in-memory SQLite is used for local test runs
# unless USE_POSTGRES_TESTS=True (e.g., GitHub Actions PostgreSQL 18 CI).
if "test" in sys.argv and not env_bool("USE_POSTGRES_TESTS", False):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }
else:
    database_url = os.getenv("DATABASE_URL", "").strip()
    if database_url:
        from urllib.parse import urlparse, unquote
        parsed_db = urlparse(database_url)
        DATABASES = {
            "default": {
                "ENGINE": "django.db.backends.postgresql",
                "NAME": unquote(parsed_db.path.lstrip("/")),
                "USER": unquote(parsed_db.username or ""),
                "PASSWORD": unquote(parsed_db.password or ""),
                "HOST": parsed_db.hostname or "127.0.0.1",
                "PORT": str(parsed_db.port or 5432),
                "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "60")),
                "OPTIONS": {},
            }
        }
    else:
        DATABASES = {
            "default": {
                "ENGINE": "django.db.backends.postgresql",
                "NAME": os.getenv("DB_NAME", "english_world_academy"),
                "USER": os.getenv("DB_USER", "postgres"),
                "PASSWORD": os.getenv("DB_PASSWORD", ""),
                "HOST": os.getenv("DB_HOST", "127.0.0.1"),
                "PORT": os.getenv("DB_PORT", "5432"),
                "CONN_MAX_AGE": int(os.getenv("DB_CONN_MAX_AGE", "60")),
                "OPTIONS": {},
            }
        }
db_sslmode = os.getenv("DB_SSLMODE")
if db_sslmode and "test" not in sys.argv:
    DATABASES["default"]["OPTIONS"]["sslmode"] = db_sslmode

# Shared cache for multi-worker DRF throttling in production (DatabaseCache on PostgreSQL)
DJANGO_CACHE_TABLE = os.getenv("DJANGO_CACHE_TABLE", "ewa_cache_table").strip() or "ewa_cache_table"
if DEBUG or "test" in sys.argv:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "ewa-local-cache",
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": DJANGO_CACHE_TABLE,
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
PROTECTED_MEDIA_ROOT = BASE_DIR / "protected_media"

# Production security defaults assume HTTPS whenever DEBUG=False and not running tests.
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", not DEBUG and "test" not in sys.argv)
SESSION_COOKIE_SECURE = env_bool("DJANGO_SESSION_COOKIE_SECURE", not DEBUG)
CSRF_COOKIE_SECURE = env_bool("DJANGO_CSRF_COOKIE_SECURE", not DEBUG)
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_AGE = int(os.getenv("DJANGO_SESSION_COOKIE_AGE", "28800"))
CSRF_COOKIE_HTTPONLY = False
SESSION_COOKIE_SAMESITE = os.getenv("DJANGO_SESSION_COOKIE_SAMESITE", "Lax")
CSRF_COOKIE_SAMESITE = os.getenv("DJANGO_CSRF_COOKIE_SAMESITE", "Lax")
SECURE_HSTS_SECONDS = int(os.getenv("DJANGO_SECURE_HSTS_SECONDS", "0" if DEBUG else "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS", False)
SECURE_HSTS_PRELOAD = env_bool("DJANGO_SECURE_HSTS_PRELOAD", False)
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"

USE_X_FORWARDED_HOST = env_bool("DJANGO_USE_X_FORWARDED_HOST", False)
USE_X_FORWARDED_PORT = env_bool("DJANGO_USE_X_FORWARDED_PORT", False)
if env_bool("DJANGO_SECURE_PROXY_SSL_HEADER", False) or USE_X_FORWARDED_HOST:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
# React SPA routes (Django no longer serves HTML pages for students).
LOGIN_URL = "/login"
LOGIN_REDIRECT_URL = "/dashboard"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework.authentication.SessionAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_RENDERER_CLASSES": (
        (
            "rest_framework.renderers.JSONRenderer",
            "rest_framework.renderers.BrowsableAPIRenderer",
        )
        if DEBUG
        else ("rest_framework.renderers.JSONRenderer",)
    ),
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": os.getenv("DRF_THROTTLE_ANON", "120/hour"),
        "user": os.getenv("DRF_THROTTLE_USER", "600/hour"),
        "contact": os.getenv("DRF_THROTTLE_CONTACT", "10/hour"),
        "review": os.getenv("DRF_THROTTLE_REVIEW", "10/hour"),
        "student_login": os.getenv("DRF_THROTTLE_STUDENT_LOGIN", "20/hour"),
        "admin_login": os.getenv("DRF_THROTTLE_ADMIN_LOGIN", "20/hour"),
        "student_register": os.getenv("DRF_THROTTLE_STUDENT_REGISTER", "5/hour"),
        "admin_password_reset": os.getenv("DRF_THROTTLE_ADMIN_RESET", "5/hour"),
        "assistant": os.getenv("DRF_THROTTLE_ASSISTANT", "20/hour"),
    },
}

# Optional AI Academy Assistant (disabled by default)
AI_ASSISTANT_ENABLED = env_bool("AI_ASSISTANT_ENABLED", False)
AI_OLLAMA_ENABLED = env_bool("AI_OLLAMA_ENABLED", False)
AI_PROVIDER_URL = os.getenv("AI_PROVIDER_URL", "http://127.0.0.1:11434").strip().rstrip("/")
AI_MODEL_NAME = os.getenv("AI_MODEL_NAME", "llama3.2:3b").strip()
AI_REQUEST_TIMEOUT_SECONDS = int(os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "8"))

# Password reset & Email configuration (Module 4)
PASSWORD_RESET_TIMEOUT = int(os.getenv("DJANGO_PASSWORD_RESET_TIMEOUT", "1800"))
EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend"
    if (DEBUG or "test" in sys.argv)
    else "django.core.mail.backends.smtp.EmailBackend",
)
EMAIL_HOST = os.getenv("EMAIL_HOST", "")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "noreply@englishworldacademy.com")
ACADEMY_ADMIN_EMAIL = os.getenv("ACADEMY_ADMIN_EMAIL", "")
FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "http://localhost:5173" if DEBUG else "")


# Fail fast if required database credentials are missing in production.
if not DEBUG and "test" not in sys.argv:
    has_db_url = bool(os.getenv("DATABASE_URL"))
    has_db_fields = all(os.getenv(k) for k in ("DB_NAME", "DB_USER", "DB_PASSWORD"))
    if not (has_db_url or has_db_fields):
        raise ImproperlyConfigured("Set DATABASE_URL or DB_NAME, DB_USER and DB_PASSWORD in the production environment.")


# -----------------------------------------------------------------------------
# Sentry Error Monitoring Configuration (Phase 4)
# -----------------------------------------------------------------------------
SENTRY_DSN = os.getenv("SENTRY_DSN", "").strip()


_SENTRY_SENSITIVE_KEYS = (
    "password",
    "current_password",
    "new_password",
    "confirm_password",
    "token",
    "uid",
    "csrfmiddlewaretoken",
    "admin_notes",
    "admin_remarks",
    "secret",
    "key",
    "phone",
    "email",
)


def _scrub_sentry_value(value):
    """Recursively scrub sensitive keys from nested dicts and lists in Sentry payloads."""
    if isinstance(value, dict):
        cleaned = {}
        for k, v in value.items():
            if any(s in str(k).lower() for s in _SENTRY_SENSITIVE_KEYS):
                cleaned[k] = "[REDACTED]"
            else:
                cleaned[k] = _scrub_sentry_value(v)
        return cleaned
    if isinstance(value, list):
        return [_scrub_sentry_value(item) for item in value]
    if isinstance(value, tuple):
        return [_scrub_sentry_value(item) for item in value]
    return value


def _scrub_query_string(query_string):
    """Redact sensitive query-string parameter values while preserving parameter names."""
    if isinstance(query_string, str):
        if not query_string:
            return query_string
        parts = []
        for segment in query_string.split("&"):
            if "=" in segment:
                k, v = segment.split("=", 1)
                if any(s in k.lower() for s in _SENTRY_SENSITIVE_KEYS):
                    parts.append(f"{k}=[REDACTED]")
                else:
                    parts.append(f"{k}={v}")
            else:
                parts.append(segment)
        return "&".join(parts)
    if isinstance(query_string, (dict, list, tuple)):
        return _scrub_sentry_value(query_string)
    return query_string


def scrub_sentry_event(event: dict, hint: dict) -> dict:
    """
    Scrub sensitive credentials, tokens, cookies, query strings, and PII from Sentry error payloads.
    Redacts passwords, CSRF tokens, session IDs, authorization headers, and contact notes.
    """
    request_data = event.get("request")
    if request_data and isinstance(request_data, dict):
        # 1. Scrub sensitive request headers
        headers = request_data.get("headers")
        if isinstance(headers, dict):
            for sensitive_header in ("cookie", "authorization", "x-csrftoken", "x-csrf-token"):
                if sensitive_header in headers:
                    headers[sensitive_header] = "[REDACTED]"

        # 2. Scrub cookie values
        if "cookies" in request_data:
            request_data["cookies"] = "[REDACTED]"

        # 3. Scrub query string parameters
        if "query_string" in request_data:
            request_data["query_string"] = _scrub_query_string(request_data["query_string"])

        # 4. Scrub nested request payload fields (dicts and lists)
        data = request_data.get("data")
        if isinstance(data, (dict, list, tuple)):
            request_data["data"] = _scrub_sentry_value(data)

    # 5. Scrub user personally identifiable information
    user_data = event.get("user")
    if user_data and isinstance(user_data, dict):
        user_data.pop("email", None)
        user_data.pop("username", None)
        user_data.pop("phone", None)
        user_data["ip_address"] = "[REDACTED]"

    return event


if SENTRY_DSN:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.django import DjangoIntegration

        sentry_sdk.init(
            dsn=SENTRY_DSN,
            integrations=[DjangoIntegration()],
            send_default_pii=False,
            traces_sample_rate=float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", "0.2")),
            environment=os.getenv("SENTRY_ENVIRONMENT", "development" if DEBUG else "production"),
            before_send=scrub_sentry_event,
        )
    except Exception:
        # Prevent Sentry initialization failure from crashing application startup
        pass


# -----------------------------------------------------------------------------
# Structured Production Logging
# -----------------------------------------------------------------------------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "[{asctime}] {levelname} [{name}] {message}",
            "style": "{",
        },
        "simple": {
            "format": "{levelname} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose" if not DEBUG else "simple",
        },
    },
    "loggers": {
        "django": {
            "handlers": ["console"],
            "level": os.getenv("DJANGO_LOG_LEVEL", "INFO"),
            "propagate": False,
        },
        "django.request": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
        "django.security": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
        "website": {
            "handlers": ["console"],
            "level": os.getenv("APP_LOG_LEVEL", "INFO"),
            "propagate": False,
        },
    },
}
