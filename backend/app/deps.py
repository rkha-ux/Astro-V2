"""Request helpers: the signed-in user, role checks, and required-text validation."""

from __future__ import annotations

from typing import Any

from fastapi import Header

from .store import ApiError, store


def current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Reads `Authorization: Bearer <token>` and returns the user it belongs to."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise ApiError(401, "Silakan masuk terlebih dahulu")
    token = authorization.split(" ", 1)[1].strip()
    with store.lock:
        uid = store.tokens.get(token)
        user = store.users.get(uid) if uid else None
    if not user:
        raise ApiError(401, "Sesi login berakhir. Silakan masuk lagi.")
    return user


def require_role(user: dict[str, Any], *roles: str) -> None:
    if user["role"] not in roles:
        raise ApiError(403, "Kamu tidak punya akses untuk aksi ini")


def require_text(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ApiError(422, f"{label} wajib diisi")
    return value.strip()


def valid_nim(nim: str) -> str:
    if not (nim.isdigit() and 10 <= len(nim) <= 12):
        raise ApiError(422, "NIM harus 10–12 digit angka")
    return nim
