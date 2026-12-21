"""The Accountable API. Run with: uvicorn backend.app.main:create_app --factory"""

import os

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend import migrations

from . import clock, routes
from .auth import current_user, make_verifier
from .db import make_engine
from .frontend import serve_frontend
from .seed import reset_database
from .settings import load_settings


def _friendly(error: dict) -> str:
    kind = error.get("type", "")
    if kind == "missing":
        return "This field is required."
    if kind == "literal_error":
        return "Choose one of the listed options."
    if kind.startswith("int") or kind in ("int_parsing", "int_type"):
        return "Enter a whole number."
    if kind == "extra_forbidden":
        return "This field is not allowed."
    msg = error.get("msg", "Check this field.")
    return msg.removeprefix("Value error, ")


def create_app(db_path: str | os.PathLike | None = None) -> FastAPI:
    settings = load_settings(db_path)
    engine = make_engine(settings)
    migrations.run(engine)

    # No docs pages: every address under /api needs sign-in, and the schema is not for strangers.
    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.engine = engine
    app.state.verify_token = make_verifier(settings)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        errors = {}
        for err in exc.errors():
            field = ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path"))
            errors.setdefault(field or "request", _friendly(err))
        first = next(iter(errors.values()), "Check the form and try again.")
        return JSONResponse(status_code=422, content={"detail": first, "errors": errors})

    app.include_router(routes.api_router, prefix="/api")

    if os.environ.get("ACCOUNTABLE_E2E"):
        # Only for the browser tests, which run on their own database: put the sample data back.
        @app.post("/api/_e2e/reset", dependencies=[Depends(current_user)])
        def e2e_reset():
            reset_database(app.state.engine, clock.today())
            return {"ok": True}

    serve_frontend(app)
    return app
