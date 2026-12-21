"""The one place that makes test tokens, for pytest and for the browser tests' stand-in."""

import time
import uuid

import jwt

TEST_KEY = "accountable-test-signing-key-never-used-outside-tests"
OTHER_KEY = "a-different-key-that-the-app-does-not-trust-at-all"


def user_id(email: str) -> str:
    """The same email always gets the same id, like a real account."""
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, email))


def make_token(email: str, *, key: str = TEST_KEY, expires_in: int = 3600) -> str:
    claims = {
        "sub": user_id(email),
        "email": email,
        "aud": "authenticated",
        "role": "authenticated",
        "exp": int(time.time()) + expires_in,
    }
    return jwt.encode(claims, key, algorithm="HS256")


def valid(email: str = "tester@example.com") -> str:
    return make_token(email)


def expired(email: str = "tester@example.com") -> str:
    return make_token(email, expires_in=-60)


def forged(email: str = "tester@example.com") -> str:
    return make_token(email, key=OTHER_KEY)


MALFORMED = "not-a-token"
