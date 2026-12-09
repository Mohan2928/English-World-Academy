from unittest.mock import patch

from django.db import OperationalError
from django.test import TestCase
from rest_framework.test import APIClient


class HealthCheckAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_health_check_returns_200_when_database_reachable(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok"})

    def test_health_check_returns_503_without_leaking_details_on_db_error(self):
        with patch("website.api_views.connection.cursor", side_effect=OperationalError("FATAL: secret password auth failed")):
            res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.json(), {"status": "unhealthy"})
        body = res.content.decode("utf-8")
        self.assertNotIn("secret", body)
        self.assertNotIn("OperationalError", body)
