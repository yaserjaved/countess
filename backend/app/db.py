"""Supabase access for the API: a service-role client (bypasses RLS, so every query here must
check ownership itself) and the bearer-token check that tells us who is calling."""

from functools import lru_cache

from fastapi import Header, HTTPException
from supabase import Client, create_client

from .config import get_settings


@lru_cache(maxsize=1)
def service_client() -> Client:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set")
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


def current_user_id(authorization: str = Header(default="")) -> str:
    """FastAPI dependency: the Supabase user behind the `Authorization: Bearer <access token>` header."""
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(status_code=401, detail="Sign in first")
    try:
        response = service_client().auth.get_user(token)
    except Exception as err:  # expired or forged token
        raise HTTPException(status_code=401, detail="Your session has expired. Sign in again.") from err
    if response is None or response.user is None:
        raise HTTPException(status_code=401, detail="Your session has expired. Sign in again.")
    return response.user.id


def user_client(token: str) -> Client:
    """A client that acts as the caller (their JWT), so row-level security and auth.uid() apply.
    Used for SQL functions written for the app, such as stock_loss()."""
    settings = get_settings()
    client = create_client(settings.supabase_url, settings.supabase_service_role_key)
    client.postgrest.auth(token)
    return client


def bearer_token(authorization: str = Header(default="")) -> str:
    return authorization.partition(" ")[2]
