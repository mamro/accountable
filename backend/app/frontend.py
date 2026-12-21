"""Serves the built frontend from the same process as the API, the way Render runs it."""

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BUILT_FRONTEND = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def serve_frontend(app: FastAPI, dist: Path = BUILT_FRONTEND) -> None:
    """Does nothing when the frontend hasn't been built, which is the case in development."""
    index = dist / "index.html"
    if not index.is_file():
        return
    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        file = (dist / path).resolve()
        # Unknown addresses get the app itself, so reloading any screen works.
        if path and file.is_file() and file.is_relative_to(dist.resolve()):
            return FileResponse(file)
        return FileResponse(index)
