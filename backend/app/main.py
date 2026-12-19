"""The Accountable API. Run with: uvicorn backend.app.main:create_app --factory"""
import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from . import clock
from .db import is_new, make_engine, metadata, resolve_db_path
from .routes import activities, contacts, dashboard, deals, meta, organizations
from .seed import load_seed, reset_database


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
    path = resolve_db_path(db_path)
    engine = make_engine(path)
    if is_new(engine):
        metadata.create_all(engine)
        with engine.begin() as conn:
            load_seed(conn, clock.today())
    else:
        metadata.create_all(engine)

    app = FastAPI(title="Accountable", docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.state.engine = engine

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        errors = {}
        for err in exc.errors():
            field = ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path"))
            errors.setdefault(field or "request", _friendly(err))
        first = next(iter(errors.values()), "Check the form and try again.")
        return JSONResponse(status_code=422, content={"detail": first, "errors": errors})

    for module in (meta, organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router, prefix="/api")

    if os.environ.get("ACCOUNTABLE_E2E"):
        # Only for the browser tests, which run on their own database: put the sample data back.
        @app.post("/api/_e2e/reset")
        def e2e_reset():
            app.state.engine.dispose()
            reset_database(path, clock.today())
            return {"ok": True}

    return app
