from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, Depends

from ..deps import current_user, require_role, require_text, valid_nim
from ..schemas import GenerateIn, StudentIn, StudentPatch
from ..security import hash_password
from ..store import SEED_PASSWORD, ApiError, store, usable_seat_codes

router = APIRouter(tags=["students & seats"])


def _student(student_id: str) -> dict[str, Any]:
    s = store.users.get(student_id)
    if not s or s["role"] != "praktikan":
        raise ApiError(404, "Praktikan tidak ditemukan")
    return s


def _own_group(user: dict[str, Any], student: dict[str, Any]) -> None:
    """An asprak may only touch students in their own group; Asst. Lab may touch anyone."""
    if user["role"] == "asprak" and student.get("asprakId") != user["id"]:
        raise ApiError(403, "Praktikan ini bukan kelompok kamu")


@router.get("/students")
def list_students(asprakId: Optional[str] = None, user: dict[str, Any] = Depends(current_user)) -> list[dict[str, Any]]:
    require_role(user, "asprak", "aslab")
    with store.lock:
        rows = [s for s in store.students() if not asprakId or s.get("asprakId") == asprakId]
        return [store.public(s) for s in sorted(rows, key=lambda s: s["nim"])]


@router.post("/students", status_code=201)
def add_student(body: StudentIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "asprak", "aslab")
    nim = valid_nim(require_text(body.nim, "NIM"))
    name = require_text(body.name, "Nama")
    asprak_id = user["id"] if user["role"] == "asprak" else (body.asprakId or None)
    with store.lock:
        if any(u["nim"] == nim for u in store.users.values()):
            raise ApiError(409, "NIM sudah terdaftar")
        uid = f"s-{nim}"
        # Added by staff: the student signs in with the lab's default password until they change it.
        store.users[uid] = {
            "id": uid, "role": "praktikan", "name": name, "nim": nim,
            "email": f"{nim}@student.telkomuniversity.ac.id",
            "password": hash_password(SEED_PASSWORD), "asprakId": asprak_id, "seat": None,
        }
        return store.public(store.users[uid])


@router.patch("/students/{student_id}")
def update_student(student_id: str, body: StudentPatch, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "asprak", "aslab")
    fields = body.model_fields_set
    with store.lock:
        s = _student(student_id)
        _own_group(user, s)
        if "nim" in fields:
            nim = valid_nim(require_text(body.nim, "NIM"))
            if any(u["nim"] == nim and u["id"] != s["id"] for u in store.users.values()):
                raise ApiError(409, "NIM sudah dipakai")
            s["nim"] = nim
        if "name" in fields:
            s["name"] = require_text(body.name, "Nama")
        if "asprakId" in fields:
            require_role(user, "aslab")
            new = body.asprakId or None
            if new and (new not in store.users or store.users[new]["role"] != "asprak"):
                raise ApiError(404, "Asprak tidak ditemukan")
            s["asprakId"] = new
            # an open ticket follows the student to the new asprak
            for t in store.waiting():
                if t["studentId"] == s["id"] and new:
                    t["asprakId"] = new
        if "seat" in fields:
            seat = body.seat or None
            if seat and seat not in usable_seat_codes():
                raise ApiError(422, f"{seat} tidak bisa dipakai")
            if seat and any(o.get("seat") == seat and o["id"] != s["id"] for o in store.students()):
                raise ApiError(409, f"{seat} sudah terisi")
            s["seat"] = seat
        return store.public(s)


@router.delete("/students/{student_id}")
def delete_student(student_id: str, user: dict[str, Any] = Depends(current_user)) -> dict[str, bool]:
    require_role(user, "asprak", "aslab")
    with store.lock:
        s = _student(student_id)
        _own_group(user, s)
        for t in store.waiting():
            if t["studentId"] == s["id"]:
                t["status"] = "cancelled"
        store.tokens = {tok: uid for tok, uid in store.tokens.items() if uid != s["id"]}
        del store.users[s["id"]]
        return {"ok": True}


@router.get("/seats")
def list_seats(_: dict[str, Any] = Depends(current_user)) -> list[dict[str, Any]]:
    with store.lock:
        return store.seats()


@router.post("/seats/generate", status_code=201)
def generate_seats(body: GenerateIn, user: dict[str, Any] = Depends(current_user)) -> dict[str, Any]:
    require_role(user, "asprak", "aslab")
    asprak_id = require_text(body.asprakId, "Asprak")
    if user["role"] == "asprak" and asprak_id != user["id"]:
        raise ApiError(403, "Kamu hanya bisa membagikan kursi untuk kelompokmu")
    with store.lock:
        assigned = store.generate_seats(asprak_id)
        return {"assigned": assigned, "seats": store.seats()}


@router.get("/stats")
def stats(_: dict[str, Any] = Depends(current_user)) -> dict[str, int]:
    with store.lock:
        return store.stats()
