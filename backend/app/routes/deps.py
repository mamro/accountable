from fastapi import Request


def get_conn(request: Request):
    """One transaction per request: commits on success, rolls back when anything raises."""
    with request.app.state.engine.begin() as conn:
        yield conn
