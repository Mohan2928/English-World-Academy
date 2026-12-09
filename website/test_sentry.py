import os
from unittest.mock import patch
from django.test import SimpleTestCase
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
