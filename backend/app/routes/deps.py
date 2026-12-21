from fastapi import Request

from ..auth import User, current_user

__all__ = ["User", "current_user", "get_conn"]


def get_conn(request: Request):
    """One transaction per request: commits on success, rolls back when anything raises."""
    with request.app.state.engine.begin() as conn:
        yield conn
