"""A stand-in for Supabase Auth, for the browser tests: made-up users and test tokens, no network.

It answers what the browser's sign-in code calls. The key that signs its tokens is the same
setting the API server was given (ACCOUNTABLE_TEST_AUTH), so the API accepts them.
"""

import json
import os
import sys
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.tests.tokens import make_token, user_id  # noqa: E402

USERS = {
    "ana@example.com": "ana-test-password",
    "bo@example.com": "bo-test-password",
}
KEY = os.environ["ACCOUNTABLE_TEST_AUTH"]
HOUR = 3600
state = {"refresh_fails": False}
# Refresh tokens work once, like Supabase's: token -> email. A used one is refused.
live_tokens: dict[str, str] = {}


def session_for(email: str) -> dict:
    refresh_token = f"refresh:{email}:{uuid.uuid4().hex}"
    live_tokens[refresh_token] = email
    return {
        "access_token": make_token(email, key=KEY),
        "refresh_token": refresh_token,
        "expires_in": HOUR,
        "token_type": "bearer",
        "user": {"id": user_id(email), "email": email},
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _send(self, status: int, body: dict | None = None):
        self.send_response(status)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        if body is None:
            self.end_headers()
            return
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def _json_body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(length) or b"{}")

    def do_OPTIONS(self):
        self._send(204)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/_test/expired-token":
            email = parse_qs(url.query).get("email", ["ana@example.com"])[0]
            self._send(200, {"access_token": make_token(email, key=KEY, expires_in=-60)})
        else:
            self._send(404, {"msg": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        grant = parse_qs(url.query).get("grant_type", [""])[0]
        body = self._json_body()
        if url.path == "/auth/v1/token" and grant == "password":
            self._password_grant(body)
        elif url.path == "/auth/v1/token" and grant == "refresh_token":
            self._refresh_grant(body)
        elif url.path == "/auth/v1/logout":
            self._send(204)
        elif url.path == "/_test/refresh-fails":
            state["refresh_fails"] = bool(body.get("on"))
            self._send(200, {"ok": True})
        else:
            self._send(404, {"msg": "not found"})

    def _password_grant(self, body: dict):
        email = body.get("email", "")
        if USERS.get(email) is None or USERS[email] != body.get("password"):
            self._send(
                400, {"error_code": "invalid_credentials", "msg": "Invalid login credentials"}
            )
        else:
            self._send(200, session_for(email))

    def _refresh_grant(self, body: dict):
        email = live_tokens.pop(str(body.get("refresh_token", "")), None)
        if state["refresh_fails"] or email is None:
            self._send(
                400, {"error_code": "refresh_token_not_found", "msg": "Invalid refresh token"}
            )
        else:
            self._send(200, session_for(email))


if __name__ == "__main__":
    port = int(os.environ.get("ACCOUNTABLE_AUTH_PORT", "8103"))
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
