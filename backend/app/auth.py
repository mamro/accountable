"""Who is calling: checks the access token Supabase issued and returns the user from it.

Nothing else in a request can name the user. Every failure is the same 401.
"""

from collections.abc import Callable
from dataclasses import dataclass

import jwt
from fastapi import HTTPException, Request
from jwt import PyJWKClient

from .db import AUTHOR_COLUMNS
from .settings import Settings

# Supabase signs with an asymmetric key; these are the algorithms it can use.
SUPABASE_ALGORITHMS = ["ES256", "RS256", "EdDSA"]
SUPABASE_AUDIENCE = "authenticated"

Claims = dict


@dataclass(frozen=True)
class User:
    id: str
    email: str

    def as_creator(self) -> dict[str, str]:
        """All four author fields, for a record that is being added."""
        return dict(zip(AUTHOR_COLUMNS, (self.id, self.email, self.id, self.email)))

    def as_editor(self) -> dict[str, str]:
        return {"updated_by_id": self.id, "updated_by_email": self.email}


def _sign_in_needed() -> HTTPException:
    return HTTPException(status_code=401, detail="Sign in to continue.")


def _test_verifier(key: str) -> Callable[[str], Claims]:
    def verify(token: str) -> Claims:
        return jwt.decode(
            token,
            key,
            algorithms=["HS256"],
            audience=SUPABASE_AUDIENCE,
            options={"require": ["exp", "sub"]},
        )

    return verify


def _supabase_verifier(supabase_url: str) -> Callable[[str], Claims]:
    keys = PyJWKClient(f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json", cache_keys=True)

    def verify(token: str) -> Claims:
        signing_key = keys.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=SUPABASE_ALGORITHMS,
            audience=SUPABASE_AUDIENCE,
            options={"require": ["exp", "sub"]},
        )

    return verify


def _nobody(_token: str) -> Claims:
    raise jwt.InvalidTokenError("No way to check sign-in is configured.")


def make_verifier(settings: Settings) -> Callable[[str], Claims]:
    if settings.test_auth_key:
        return _test_verifier(settings.test_auth_key)
    if settings.supabase_url:
        return _supabase_verifier(settings.supabase_url)
    return _nobody


def _bearer_token(request: Request) -> str:
    scheme, _, token = request.headers.get("Authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _sign_in_needed()
    return token.strip()


def current_user(request: Request) -> User:
    token = _bearer_token(request)
    try:
        claims = request.app.state.verify_token(token)
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(
            status_code=503, detail="Sign-in can't be checked right now. Try again."
        )
    except jwt.PyJWTError:
        raise _sign_in_needed()
    if not claims.get("email"):
        raise _sign_in_needed()
    return User(id=str(claims["sub"]), email=claims["email"])
