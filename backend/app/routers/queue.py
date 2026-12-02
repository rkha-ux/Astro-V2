from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, Depends

from ..deps import current_user, require_role, require_text
from ..schemas import RaiseIn, ReassignIn
from ..store import ApiError, now_ms, store

router = APIRouter(tags=["queue"])


def _for_viewer(ticket: dict[str, Any], user: dict[str, Any]) -> dict[str, Any]:
    """Students see other students' tickets by PC only, never by name or NIM."""
    if user["role"] == "praktikan" and ticket["studentId"] != user["id"]:
        return {**ticket, "studentName": "—", "nim": "—"}
    return ticket


def _open_ticket(ticket_id: str) -> dict[str, Any]:
    t = store.tickets.get(ticket_id)
    if not t or t["status"] != "waiting":
        raise ApiError(404, "Tiket tidak aktif")
    return t


@router.get("/queue")
def list_queue(asprakId: Optional[str] = None, user: dict[str, Any] = Depends(current_user)) -> list[dict[str, Any]]:
    with store.lock:
        rows = [t for t in store.waiting() if not asprakId or t["asprakId"] == asprakId]
        return [_for_viewer(store.enrich(t), user) for t in rows]


@router.get("/queue/student/{student_id}")
def my_ticket(student_id: str, user: dict[str, Any] = Depends(current_user)) -> Optional[dict[str, Any]]:
    if user["role"] == "praktikan" and user["id"] != student_id:
        raise ApiError(403, "Kamu hanya bisa melihat tiketmu sendiri")
    with store.lock:
        t = next((x for x in store.waiting() if x["studentId"] == student_id), None)
        return store.enrich(t) if t else None


@router.post("/queue", status_code=201)
def raise_hand(body: RaiseIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    student_id = require_text(body.studentId, "Praktikan")
    if user["role"] == "praktikan" and student_id != user["id"]:
        raise ApiError(403, "Kamu hanya bisa mengangkat tangan untuk dirimu sendiri")
    with store.lock:
        s = store.users.get(student_id)
        if not s or s["role"] != "praktikan":
            raise ApiError(404, "Praktikan tidak ditemukan")
        if not s.get("asprakId"):
            raise ApiError(409, "Kamu belum punya Asprak. Hubungi Asst. Lab.")
        existing = next((t for t in store.waiting() if t["studentId"] == s["id"]), None)
        if existing:
            return store.enrich(existing)  # one open ticket per student
        tid = store.next_id("t")
        store.tickets[tid] = {
            "id": tid, "studentId": s["id"], "asprakId": s["asprakId"],
            "createdAt": now_ms(), "status": "waiting", "closedAt": None,
        }
        return store.enrich(store.tickets[tid])


@router.post("/queue/{ticket_id}/resolve")
def resolve(ticket_id: str, user: dict[str, Any] = Depends(current_user)) -> dict[str, bool]:
    require_role(user, "asprak", "aslab")
    with store.lock:
        t = _open_ticket(ticket_id)
        if user["role"] == "asprak" and t["asprakId"] != user["id"]:
            raise ApiError(403, "Tiket ini milik Asprak lain")
        t["status"] = "resolved"
        t["closedAt"] = now_ms()
        return {"ok": True}


@router.delete("/queue/{ticket_id}")
def cancel(ticket_id: str, user: dict[str, Any] = Depends(current_user)) -> dict[str, bool]:
    with store.lock:
        t = _open_ticket(ticket_id)
        if user["role"] == "praktikan" and t["studentId"] != user["id"]:
            raise ApiError(403, "Kamu hanya bisa membatalkan panggilanmu sendiri")
        t["status"] = "cancelled"
        t["closedAt"] = now_ms()
        return {"ok": True}


@router.patch("/queue/{ticket_id}")
def reassign(ticket_id: str, body: ReassignIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "aslab")
    asprak_id = require_text(body.asprakId, "Asprak")
    with store.lock:
        t = _open_ticket(ticket_id)
        a = store.users.get(asprak_id)
        if not a or a["role"] != "asprak":
            raise ApiError(404, "Asprak tidak ditemukan")
        t["asprakId"] = a["id"]
        return store.enrich(t)
