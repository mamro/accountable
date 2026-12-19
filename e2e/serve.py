"""Starts the API for the browser tests: a fresh database with the sample data, a fixed 'today'."""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import uvicorn  # noqa: E402

from backend.app.main import create_app  # noqa: E402

if __name__ == "__main__":
    db = Path(os.environ["ACCOUNTABLE_DB"])
    keep = os.environ.get("ACCOUNTABLE_KEEP_DB") == "1"
    if not keep:
        for suffix in ("", "-journal", "-wal", "-shm"):
            Path(str(db) + suffix).unlink(missing_ok=True)
    uvicorn.run(
        create_app(db),
        host="127.0.0.1",
        port=int(os.environ.get("ACCOUNTABLE_API_PORT", "8101")),
        log_level="warning",
    )
