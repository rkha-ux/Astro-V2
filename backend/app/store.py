"""In-memory JSON/dict store.

Everything lives in plain dicts inside one `Store` object, guarded by a lock
(uvicorn runs sync endpoints in a thread pool). Data resets when the server restarts.
"""

from __future__ import annotations

import threading
import time
from typing import Any

from .security import hash_password

# Lab seat layout, the same as the lab's seat generator: seats 1-50 in 5 columns of 10
# (column 1 holds seats 1-10). Seats 1 and 2 stay empty.
SEATS_PER_COLUMN = 10
LAB_COLUMNS = 5
LAB_SEATS = SEATS_PER_COLUMN * LAB_COLUMNS
DISABLED_SEATS = frozenset({1, 2})
USABLE_SEATS = LAB_SEATS - len(DISABLED_SEATS)
SEED_PASSWORD = "praktikum"


def now_ms() -> int:
    return int(time.time() * 1000)


def seat_code(index: int) -> str:
    return f"PC-{index:02d}"


def seat_pos(code: str) -> dict[str, Any]:
    index = int("".join(ch for ch in code if ch.isdigit()))
    col, row = divmod(index - 1, SEATS_PER_COLUMN)
    return {"index": index, "col": col, "row": row, "jalur": f"Kolom {col + 1}", "disabled": index in DISABLED_SEATS}


def usable_seat_codes() -> list[str]:
    return [seat_code(i) for i in range(1, LAB_SEATS + 1) if i not in DISABLED_SEATS]


class ApiError(Exception):
    """Raised by store/routers; turned into {"message": ...} with this status."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


class Store:
    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.users: dict[str, dict[str, Any]] = {}
        self.sessions: dict[str, dict[str, Any]] = {}
        self.tickets: dict[str, dict[str, Any]] = {}
        self.tokens: dict[str, str] = {}  # token -> user id
        self.seq = 100
        self.seed()

    # ───────────────────────── seed ─────────────────────────

    def seed(self) -> None:
        now = now_ms()
        self.users.clear()
        self.sessions.clear()
        self.tickets.clear()
        self.tokens.clear()
        self.seq = 100
        pw = hash_password(SEED_PASSWORD)

        def add(**u: Any) -> None:
            self.users[u["id"]] = {"email": None, "asprakId": None, "seat": None, **u, "password": pw}

        add(id="u-rzp", role="asprak", name="Rizky Pratama", nim="RZP", email="rizky@lab.example")
        add(id="u-dwa", role="asprak", name="Dewi Anggraini", nim="DWA", email="dewi@lab.example")
        add(id="u-fjn", role="asprak", name="Fajar Nugroho", nim="FJN", email="fajar@lab.example")
        add(id="u-aslab", role="aslab", name="Sari Wulandari", nim="ASLAB01", email="aslab@lab.example")

        # each group sits together in one column; seats 1 and 2 stay empty
        students = [
            ("Dimas Prasetyo", "01", "u-rzp", 3), ("Anisa Rahma", "02", "u-rzp", 4),
            ("Citra Lestari", "05", "u-rzp", 5), ("Eka Putri Ayu", "07", "u-rzp", 7),
            ("Budi Santoso", "08", "u-rzp", 8), ("Farhan Hakim", "09", "u-rzp", 9),
            ("Gilang Ramadhan", "14", "u-dwa", 11), ("Hana Safitri", "15", "u-dwa", 12),
            ("Indra Wijaya", "16", "u-dwa", 13), ("Joko Susilo", "17", "u-dwa", 15),
            ("Kirana Ayu", "18", "u-dwa", 16), ("Laras Sekar", "21", "u-fjn", 21),
            ("Made Surya", "22", "u-fjn", 22), ("Nadia Putri", "23", "u-fjn", 24),
            ("Oki Saputra", "24", "u-fjn", 25), ("Putu Arya", "25", "u-fjn", 26),
        ]
        for name, suffix, asprak_id, seat in students:
            nim = f"1030124400{suffix}"
            add(
                id=f"s-{nim}", role="praktikan", name=name, nim=nim,
                email=f"{name.split()[0].lower()}@student.telkomuniversity.ac.id",
                asprakId=asprak_id, seat=seat_code(seat),
            )

        left = (1 * 3600 + 42 * 60 + 15) * 1000
        self.sessions["ses-1"] = {
            "id": "ses-1", "course": "Sistem Operasi", "className": "IF-48-INT", "lab": "Lab Informatika",
            "startedAt": now + left - 2 * 3600 * 1000, "endsAt": now + left, "active": True,
        }
        self.sessions["ses-2"] = {
            "id": "ses-2", "course": "Struktur Data", "className": "IF-48-02", "lab": "Lab Informatika",
            "startedAt": now + 3 * 3600 * 1000, "endsAt": now + 5 * 3600 * 1000, "active": False,
        }

        for tid, nim, asprak_id, ago in [
            ("t-1", "103012440002", "u-rzp", 7 * 60_000),
            ("t-2", "103012440005", "u-rzp", 4 * 60_000 + 30_000),
            ("t-3", "103012440018", "u-dwa", 2 * 60_000 + 10_000),
        ]:
            self.tickets[tid] = {
                "id": tid, "studentId": f"s-{nim}", "asprakId": asprak_id,
                "createdAt": now - ago, "status": "waiting", "closedAt": None,
            }

    # ───────────────────────── helpers ─────────────────────────

    def next_id(self, prefix: str) -> str:
        self.seq += 1
        return f"{prefix}-{self.seq}"

    @staticmethod
    def public(u: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in u.items() if k != "password"}

    def students(self) -> list[dict[str, Any]]:
        return [u for u in self.users.values() if u["role"] == "praktikan"]

    def aspraks(self) -> list[dict[str, Any]]:
        return [u for u in self.users.values() if u["role"] == "asprak"]

    def waiting(self) -> list[dict[str, Any]]:
        return sorted((t for t in self.tickets.values() if t["status"] == "waiting"), key=lambda t: t["createdAt"])

    def enrich(self, t: dict[str, Any]) -> dict[str, Any]:
        s = self.users.get(t["studentId"]) or {}
        a = self.users.get(t["asprakId"]) or {}
        mine = [x for x in self.waiting() if x["asprakId"] == t["asprakId"]]
        position = next((i + 1 for i, x in enumerate(mine) if x["id"] == t["id"]), 0)
        return {
            "id": t["id"], "studentId": t["studentId"],
            "studentName": s.get("name", "—"), "nim": s.get("nim", "—"), "seat": s.get("seat"),
            "asprakId": t["asprakId"], "asprakName": a.get("name", "—"), "asprakCode": a.get("nim", "—"),
            "createdAt": t["createdAt"], "position": position,
        }

    def seats(self) -> list[dict[str, Any]]:
        by_seat = {s["seat"]: s for s in self.students() if s.get("seat")}
        raised = {t["studentId"]: self.enrich(t)["position"] for t in self.waiting()}
        out = []
        for i in range(1, LAB_SEATS + 1):
            code = seat_code(i)
            pos = seat_pos(code)
            s = by_seat.get(code)
            out.append({
                "code": code, **pos,
                "student": {"id": s["id"], "name": s["name"], "nim": s["nim"], "asprakId": s.get("asprakId"), "asprakCode": (self.users.get(s.get("asprakId") or "") or {}).get("nim")} if s else None,
                "raised": raised.get(s["id"]) if s else None,
            })
        return out

    def generate_seats(self, asprak_id: str) -> int:
        """Seat one asprak's group together: the run of free seats that spans the fewest
        columns, then the tightest numbers, then the lowest numbers. Seats 1 and 2 are never used."""
        group = sorted((s for s in self.students() if s.get("asprakId") == asprak_id), key=lambda s: s["nim"])
        if not group:
            raise ApiError(409, "Belum ada praktikan di kelompok ini")
        taken_by_others = sum(1 for s in self.students() if s.get("asprakId") != asprak_id and s.get("seat"))
        if len(group) > USABLE_SEATS - taken_by_others:
            raise ApiError(409, "Kursi kosong tidak cukup untuk semua praktikan")
        for s in group:
            s["seat"] = None
        taken = {s["seat"] for s in self.students() if s.get("seat")}
        free = [c for c in usable_seat_codes() if c not in taken]

        best, best_score = free[: len(group)], None
        for start in range(0, len(free) - len(group) + 1):
            block = free[start : start + len(group)]
            pos = [seat_pos(c) for c in block]
            score = (len({p["col"] for p in pos}), pos[-1]["index"] - pos[0]["index"], pos[0]["index"])
            if best_score is None or score < best_score:
                best, best_score = block, score
        for s, code in zip(group, best):
            s["seat"] = code
        return len(group)

    def stats(self) -> dict[str, int]:
        return {
            "present": sum(1 for s in self.students() if s.get("seat")),
            "activeTickets": len(self.waiting()),
            "aspraksOnDuty": len(self.aspraks()),
            "seatsTotal": USABLE_SEATS,
        }


store = Store()
