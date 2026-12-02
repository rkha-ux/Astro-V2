from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header

from ..deps import current_user, require_text, valid_nim
from ..schemas import LoginIn, RegisterIn
from ..security import hash_password, new_token, verify_password
from ..store import ApiError, store

router = APIRouter(tags=["auth"])

ROLE_LABEL = {"praktikan": "Praktikan", "asprak": "Asprak", "aslab": "Asst. Lab"}
CAMPUS_DOMAIN = "@student.telkomuniversity.ac.id"


@router.post("/auth/register", status_code=201)
def register(body: RegisterIn) -> dict[str, Any]:
    name = require_text(body.name, "Nama lengkap")
    nim = valid_nim(require_text(body.nim, "NIM"))
    email = require_text(body.email, "Email").lower()
    password = require_text(body.password, "Password")
    if not email.endswith(CAMPUS_DOMAIN):
        raise ApiError(422, f"Gunakan email {CAMPUS_DOMAIN}")
    if len(password) < 8:
        raise ApiError(422, "Password minimal 8 karakter")
    with store.lock:
        if any(u["nim"] == nim for u in store.users.values()):
            raise ApiError(409, "NIM sudah terdaftar")
        if any((u.get("email") or "").lower() == email for u in store.users.values()):
            raise ApiError(409, "Email sudah terdaftar")
        uid = f"s-{nim}"
        store.users[uid] = {
            "id": uid, "role": "praktikan", "name": name, "nim": nim, "email": email,
            "password": hash_password(password), "asprakId": None, "seat": None,
        }
        return {"user": store.public(store.users[uid])}


@router.post("/auth/login")
def login(body: LoginIn) -> dict[str, Any]:
    login_id = require_text(body.userId, "User ID / NIM").upper()
    password = body.password or ""
    with store.lock:
        user = next(
            (u for u in store.users.values() if u["nim"].upper() == login_id or (u.get("email") or "").upper() == login_id),
            None,
        )
        if not user or not verify_password(password, user["password"]):
            raise ApiError(401, "User ID atau password salah")
        if body.role and user["role"] != body.role:
            raise ApiError(403, f"Akun ini terdaftar sebagai {ROLE_LABEL[user['role']]}")
        token = new_token()
        store.tokens[token] = user["id"]
        return {"token": token, "user": store.public(user)}


@router.post("/auth/logout")
def logout(authorization: str | None = Header(default=None)) -> dict[str, bool]:
    if authorization and authorization.lower().startswith("bearer "):
        with store.lock:
            store.tokens.pop(authorization.split(" ", 1)[1].strip(), None)
    return {"ok": True}


@router.get("/auth/me")
def me(user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    return store.public(user)


@router.get("/users/{user_id}")
def get_user(user_id: str, _: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    with store.lock:
        u = store.users.get(user_id)
        if not u:
            raise ApiError(404, "Pengguna tidak ditemukan")
        return store.public(u)


@router.get("/aspraks")
def list_aspraks(_: dict[str, Any] = Depends(current_user)) -> list[dict[str, Any]]:
    with store.lock:
        return [store.public(a) for a in store.aspraks()]
