import re

import pytest
from fastapi.testclient import TestClient

from . import tokens
from .conftest import make_org, signed_in

SIGN_IN = {"detail": "Sign in to continue."}


def api_routes(app) -> list[tuple[str, str]]:
    """Every method and path under /api, taken from the app's own schema, so a new route can't be missed."""
    found = [
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, operations in app.openapi()["paths"].items()
        if path.startswith("/api")
        for method in operations
    ]
    assert len(found) > 20
    return sorted(found)


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


BAD_HEADERS = {
    "no token": {},
    "malformed": bearer(tokens.MALFORMED),
    "forged": bearer(tokens.forged()),
    "expired": bearer(tokens.expired()),
    "wrong scheme": {"Authorization": f"Basic {tokens.valid()}"},
    "empty bearer": {"Authorization": "Bearer "},
}


@pytest.mark.parametrize("headers", BAD_HEADERS.values(), ids=BAD_HEADERS.keys())
def test_every_route_refuses_without_a_good_token(app, headers):
    with TestClient(app, headers=headers) as c:
        for method, path in api_routes(app):
            r = c.request(method, path, json={})
            assert (r.status_code, r.json()) == (401, SIGN_IN), f"{method} {path}"


def test_an_unknown_address_under_api_is_not_a_way_around_sign_in(app):
    assert TestClient(app).get("/api/docs").status_code in (401, 404)
    assert TestClient(app).get("/api/openapi.json").status_code in (401, 404)


def test_a_valid_token_gets_through(client):
    assert client.get("/api/meta").status_code == 200


def test_a_token_without_an_email_is_refused(app):
    import jwt

    token = jwt.encode(
        {"sub": "x", "aud": "authenticated", "exp": 4102444800}, tokens.TEST_KEY, algorithm="HS256"
    )
    assert TestClient(app).get("/api/meta", headers=bearer(token)).status_code == 401


def test_the_user_comes_from_the_token_never_the_body(empty):
    r = empty.post(
        "/api/organizations",
        json={
            "name": "Acme",
            "created_by_id": "someone-else",
            "created_by_email": "someone@else.com",
            "updated_by_id": "someone-else",
            "updated_by_email": "someone@else.com",
        },
    )
    assert r.status_code == 201
    assert r.json()["created_by_email"] == "tester@example.com"
    assert r.json()["updated_by_email"] == "tester@example.com"
    assert r.json()["created_by_id"] == tokens.user_id("tester@example.com")


def test_author_fields_in_an_edit_body_are_ignored(empty):
    org = make_org(empty)
    r = empty.patch(f"/api/organizations/{org}", json={"notes": "x", "updated_by_email": "no@no"})
    assert r.status_code == 200
    assert r.json()["updated_by_email"] == "tester@example.com"


def test_without_any_sign_in_setting_nobody_gets_in(monkeypatch, tmp_path):
    from backend.app.main import create_app

    app = create_app(tmp_path / "t.db")
    # A valid-looking token means nothing when the app has no way to check it.
    c = TestClient(app, headers=bearer(tokens.valid()))
    assert c.get("/api/meta").status_code == 401


def test_signed_in_users_are_told_apart(app):
    with signed_in(app, "ana@example.com") as ana, signed_in(app, "bo@example.com") as bo:
        org = ana.post("/api/organizations", json={"name": "Two Hands"}).json()["id"]
        edited = bo.patch(f"/api/organizations/{org}", json={"notes": "n"}).json()
        assert edited["created_by_email"] == "ana@example.com"
        assert edited["updated_by_email"] == "bo@example.com"
