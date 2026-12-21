from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app.frontend import serve_frontend


def built_frontend(tmp_path) -> TestClient:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html>the app</html>")
    (dist / "assets" / "app.js").write_text("console.log(1)")
    (dist / "favicon.txt").write_text("icon")
    (tmp_path / "secret.txt").write_text("not for the web")
    app = FastAPI()

    @app.get("/api/ping")
    def ping():
        return {"ok": True}

    serve_frontend(app, dist)
    return TestClient(app)


def test_every_address_that_is_not_the_api_gets_the_app(tmp_path):
    c = built_frontend(tmp_path)
    for path in ("/", "/deals", "/organizations/3", "/no/such/page"):
        r = c.get(path)
        assert (r.status_code, r.text) == (200, "<html>the app</html>"), path


def test_built_files_are_served_as_they_are(tmp_path):
    c = built_frontend(tmp_path)
    assert c.get("/assets/app.js").text == "console.log(1)"
    assert c.get("/favicon.txt").text == "icon"


def test_the_api_is_untouched_and_an_unknown_api_address_is_a_plain_404(tmp_path):
    c = built_frontend(tmp_path)
    assert c.get("/api/ping").json() == {"ok": True}
    assert c.get("/api/nothing").status_code == 404
    assert c.get("/api/nothing").json() == {"detail": "Not Found"}


def test_it_cannot_be_asked_for_files_outside_the_build(tmp_path):
    c = built_frontend(tmp_path)
    r = c.get("/%2e%2e/secret.txt")
    assert "not for the web" not in r.text


def test_without_a_build_it_serves_nothing(tmp_path):
    app = FastAPI()
    serve_frontend(app, tmp_path / "missing")
    assert TestClient(app).get("/").status_code == 404
