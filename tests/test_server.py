import tempfile
import unittest
from pathlib import Path

from app import PASSWORD, create_app

ORIGIN = "https://study.example"
HEADERS = {"Origin": ORIGIN}


class OwnerAccessTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.app = create_app(
            Path(self.folder.name), ORIGIN, PASSWORD.hash("test-only")
        )
        self.client = self.app.test_client()

    def login(self, password="test-only"):
        return self.client.post(
            "/login", base_url=ORIGIN, data={"password": password}, headers=HEADERS
        )

    def test_protects_resources_and_sessions(self):
        for path in [
            "/assets/example.js",
            "/api/progress",
            "/clang/runtime-manifest.v1.json",
        ]:
            self.assertEqual(self.client.get(path, base_url=ORIGIN).status_code, 401)
        self.assertEqual(self.login("wrong").status_code, 403)
        response = self.login()
        self.assertEqual(response.status_code, 303)
        for flag in ["__Host-session", "Secure", "HttpOnly", "SameSite=Strict"]:
            self.assertIn(flag, response.headers["Set-Cookie"])
        self.assertEqual(
            self.client.get("/api/progress", base_url=ORIGIN).status_code, 200
        )
        self.client.post("/logout", base_url=ORIGIN, headers=HEADERS)
        self.assertEqual(
            self.client.get("/api/progress", base_url=ORIGIN).status_code, 401
        )

    def test_cross_origin_and_wrong_host_rejected(self):
        attack = {"Origin": "https://other.example"}
        self.assertEqual(
            self.client.post("/login", base_url=ORIGIN, headers=attack).status_code, 403
        )
        self.assertEqual(
            self.client.get("/login", base_url="https://other.example").status_code, 400
        )

    def test_progress_survives_new_session_and_rejects_stale_writes(self):
        self.login()
        payload = {"revision": 0, "data": {"drafts": {"layout": "abc"}}}
        for expected in (200, 409):
            response = self.client.put(
                "/api/progress", json=payload, base_url=ORIGIN, headers=HEADERS
            )
            self.assertEqual(response.status_code, expected)
        self.client = self.app.test_client()
        self.login()
        state = self.client.get("/api/progress", base_url=ORIGIN).get_json()
        self.assertEqual(state, {"revision": 1, "data": payload["data"]})

    def test_login_throttled(self):
        for _ in range(10):
            self.assertEqual(self.login("wrong").status_code, 403)
        self.assertEqual(self.login("wrong").status_code, 429)
