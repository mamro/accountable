"""Every module in this package that has a `router` is part of the API, behind sign-in.

Finding them here means a new route module needs no edit elsewhere, and no route can be
added outside sign-in by forgetting a line.
"""

import importlib
import pkgutil

from fastapi import APIRouter, Depends

from .deps import current_user

api_router = APIRouter(dependencies=[Depends(current_user)])

for _module in pkgutil.iter_modules(__path__):
    _router = getattr(importlib.import_module(f"{__name__}.{_module.name}"), "router", None)
    if _router is not None:
        api_router.include_router(_router)
