import os
from unittest.mock import patch
from django.test import SimpleTestCase, TestCase
from academy.settings import scrub_sentry_event, SENTRY_DSN


class SentryConfigurationTests(SimpleTestCase):
    """
    Test suite for Sentry error monitoring configuration and PII scrubbing.
    """

    def test_sentry_disabled_when_dsn_missing(self):
        """
        Verify that Sentry is not initialized if SENTRY_DSN is not configured.
        """
        # In current test run without SENTRY_DSN env var, SENTRY_DSN should be empty string
        # or disabled by default.
        self.assertFalse(bool(os.getenv("SENTRY_DSN", "")), "SENTRY_DSN should be empty by default in tests.")

    def test_scrub_sentry_event_redacts_sensitive_headers(self):
        """
        Verify that Cookie, Authorization, and CSRF token headers are redacted.
        """
        mock_event = {
            "request": {
                "headers": {
                    "cookie": "sessionid=xyz123; csrftoken=abc789",
                    "authorization": "Bearer secret-token",
                    "x-csrftoken": "abc789",
                    "x-csrf-token": "abc789",
                    "content-type": "application/json",
                },
                "cookies": {"sessionid": "xyz123"},
            }
        }
        scrubbed = scrub_sentry_event(mock_event, {})
        headers = scrubbed["request"]["headers"]

        self.assertEqual(headers["cookie"], "[REDACTED]")
        self.assertEqual(headers["authorization"], "[REDACTED]")
        self.assertEqual(headers["x-csrftoken"], "[REDACTED]")
        self.assertEqual(headers["x-csrf-token"], "[REDACTED]")
        self.assertEqual(headers["content-type"], "application/json")
        self.assertEqual(scrubbed["request"]["cookies"], "[REDACTED]")

    def test_scrub_sentry_event_redacts_passwords_and_tokens_in_payload(self):
        """
        Verify that passwords, tokens, and admin notes in request body are redacted.
        """
        mock_event = {
            "request": {
                "data": {
                    "username": "student1",
                    "password": "SuperSecretPassword123!",
                    "new_password": "NewSecretPassword456!",
                    "csrfmiddlewaretoken": "csrf123token",
                    "admin_notes": "Internal private remarks",
                    "course_id": 4,
                }
            }
        }
        scrubbed = scrub_sentry_event(mock_event, {})
        data = scrubbed["request"]["data"]

        self.assertEqual(data["password"], "[REDACTED]")
        self.assertEqual(data["new_password"], "[REDACTED]")
        self.assertEqual(data["csrfmiddlewaretoken"], "[REDACTED]")
        self.assertEqual(data["admin_notes"], "[REDACTED]")
        self.assertEqual(data["course_id"], 4)

    def test_scrub_sentry_event_redacts_user_pii(self):
        """
        Verify that user email, username, and IP address are stripped or redacted.
        """
        mock_event = {
            "user": {
                "id": 42,
                "email": "student@example.com",
                "username": "student_john",
                "phone": "+91 9876543210",
                "ip_address": "192.168.1.100",
            }
        }
        scrubbed = scrub_sentry_event(mock_event, {})
        user = scrubbed["user"]

        self.assertEqual(user["id"], 42)
        self.assertNotIn("email", user)
        self.assertNotIn("username", user)
        self.assertNotIn("phone", user)
        self.assertEqual(user["ip_address"], "[REDACTED]")

    def test_scrub_sentry_event_redacts_query_string_and_nested_lists(self):
        """
        Verify query-string parameters and nested dict/list payloads are redacted.
        """
        mock_event = {
            "request": {
                "query_string": "uid=MTI&token=reset-abc-123&email=admin@example.com&page=2",
                "data": {
                    "items": [
                        {"course_id": 1, "token": "nested-secret"},
                        {"nested": {"password": "pw123", "title": "Grammar"}},
                    ],
                    "notes": ["ok", {"admin_remarks": "private note"}],
                },
            }
        }
        scrubbed = scrub_sentry_event(mock_event, {})
        qs = scrubbed["request"]["query_string"]
        self.assertIn("uid=[REDACTED]", qs)
        self.assertIn("token=[REDACTED]", qs)
        self.assertIn("email=[REDACTED]", qs)
        self.assertIn("page=2", qs)
        self.assertNotIn("reset-abc-123", qs)
        self.assertNotIn("admin@example.com", qs)

        data = scrubbed["request"]["data"]
        self.assertEqual(data["items"][0]["token"], "[REDACTED]")
        self.assertEqual(data["items"][0]["course_id"], 1)
        self.assertEqual(data["items"][1]["nested"]["password"], "[REDACTED]")
        self.assertEqual(data["items"][1]["nested"]["title"], "Grammar")
        self.assertEqual(data["notes"][1]["admin_remarks"], "[REDACTED]")


class DjangoSecurityDefaultsTests(TestCase):
    """
    Verify Module 11 Step 2 DRF, session, HSTS, and shared cache defaults.
    """

    def test_drf_defaults_and_session_age(self):
        from django.conf import settings
        self.assertIn(
            "rest_framework.permissions.IsAuthenticated",
            settings.REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"],
        )
        self.assertEqual(settings.SESSION_COOKIE_AGE, 28800)
        self.assertEqual(settings.DJANGO_CACHE_TABLE, "ewa_cache_table")
        self.assertIn(
            "rest_framework.renderers.JSONRenderer",
            settings.REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"],
        )

    def test_public_endpoints_remain_accessible_with_is_authenticated_default(self):
        from django.test import Client
        client = Client()
        self.assertEqual(client.get("/api/health/").status_code, 200)
        self.assertEqual(client.get("/api/auth/status/").status_code, 200)
        self.assertEqual(client.get("/api/courses/").status_code, 200)
        self.assertEqual(client.get("/api/students/me/").status_code, 403)

    def test_production_defaults_evaluate_securely_in_subprocess(self):
        import subprocess
        import sys
        code = (
            "import os, sys; "
            "sys.argv = ['manage.py', 'check']; "
            "os.environ['DJANGO_DEBUG'] = 'False'; "
            "os.environ['DJANGO_SECRET_KEY'] = 'a-very-long-test-secret-key-at-least-32-chars'; "
            "os.environ['DB_NAME'] = 'd'; os.environ['DB_USER'] = 'u'; os.environ['DB_PASSWORD'] = 'p'; "
            "import django; from django.conf import settings; "
            "assert settings.SECURE_HSTS_SECONDS == 31536000; "
            "assert settings.SESSION_COOKIE_AGE == 28800; "
            "assert settings.CACHES['default']['BACKEND'] == 'django.core.cache.backends.db.DatabaseCache'; "
            "assert settings.CACHES['default']['LOCATION'] == 'ewa_cache_table'; "
            "assert settings.REST_FRAMEWORK['DEFAULT_RENDERER_CLASSES'] == ('rest_framework.renderers.JSONRenderer',); "
            "assert settings.REST_FRAMEWORK['DEFAULT_PERMISSION_CLASSES'] == ('rest_framework.permissions.IsAuthenticated',); "
            "print('PROD_DEFAULTS_OK')"
        )
        env = os.environ.copy()
        env["DJANGO_SETTINGS_MODULE"] = "academy.settings"
        res = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, env=env)
        self.assertEqual(res.returncode, 0, res.stderr)
        self.assertIn("PROD_DEFAULTS_OK", res.stdout)
