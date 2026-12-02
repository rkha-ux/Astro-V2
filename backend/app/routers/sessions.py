from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from ..deps import current_user, require_role, require_text
from ..schemas import SessionIn
from ..store import ApiError, now_ms, store

router = APIRouter(tags=["sessions"])


@router.get("/sessions")
def list_sessions(_: dict[str, Any] = Depends(current_user)) -> list[dict[str, Any]]:
    with store.lock:
        return sorted(store.sessions.values(), key=lambda s: s["startedAt"])


@router.get("/sessions/active")
def active_session(_: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    with store.lock:
        s = next((x for x in store.sessions.values() if x["active"]), None)
        if not s:
            raise ApiError(404, "Tidak ada sesi aktif")
        return s


@router.post("/sessions", status_code=201)
def create_session(body: SessionIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "aslab")
    started = body.startedAt or now_ms()
    duration = body.durationMin or 120
    if duration <= 0 or duration > 12 * 60:
        raise ApiError(422, "Durasi harus 1–720 menit")
    with store.lock:
        sid = store.next_id("ses")
        store.sessions[sid] = {
            "id": sid,
            "course": require_text(body.course, "Mata kuliah"),
            "className": require_text(body.className, "Kelas"),
            "lab": require_text(body.lab, "Ruang lab"),
            "startedAt": started,
            "endsAt": started + duration * 60_000,
            "active": False,
        }
        return store.sessions[sid]


@router.patch("/sessions/{session_id}")
def update_session(session_id: str, body: SessionIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "aslab")
    with store.lock:
        s = store.sessions.get(session_id)
        if not s:
            raise ApiError(404, "Sesi tidak ditemukan")
        if body.course is not None:
            s["course"] = require_text(body.course, "Mata kuliah")
        if body.className is not None:
            s["className"] = require_text(body.className, "Kelas")
        if body.lab is not None:
            s["lab"] = require_text(body.lab, "Ruang lab")
        if body.durationMin:
            s["endsAt"] = s["startedAt"] + body.durationMin * 60_000
        if body.active is True:
            for other in store.sessions.values():
                other["active"] = False
            s["active"] = True
        elif body.active is False:
            s["active"] = False
        return s


@router.delete("/sessions/{session_id}")
def delete_session(session_id: str, user: dict[str, Any] = Depends(current_user)) -> dict[str, bool]:
    require_role(user, "aslab")
    with store.lock:
        if session_id not in store.sessions:
            raise ApiError(404, "Sesi tidak ditemukan")
        del store.sessions[session_id]
        return {"ok": True}
