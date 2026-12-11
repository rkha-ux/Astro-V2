"""End-to-end tests over HTTP (FastAPI TestClient) for every route the frontend uses."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.store import SEED_PASSWORD, store

client = TestClient(app)


@pytest.fixture(autouse=True)
def fresh_data():
    store.seed()
    yield


def login(user_id: str, role: str) -> dict[str, str]:
    r = client.post("/api/auth/login", json={"userId": user_id, "password": SEED_PASSWORD, "role": role})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


BUDI = "s-103012440008"


# ───────────── auth ─────────────

def test_register_then_login():
    r = client.post("/api/auth/register", json={
        "name": "Rani Kusuma", "nim": "103012440099",
        "email": "rani@student.telkomuniversity.ac.id", "password": "rahasia123",
    })
    assert r.status_code == 201
    assert "password" not in r.json()["user"]
    r = client.post("/api/auth/login", json={"userId": "103012440099", "password": "rahasia123", "role": "praktikan"})
    assert r.status_code == 200 and r.json()["user"]["name"] == "Rani Kusuma"


@pytest.mark.parametrize("body,message", [
    ({"name": "", "nim": "103012440099", "email": "a@student.telkomuniversity.ac.id", "password": "rahasia123"}, "Nama lengkap wajib diisi"),
    ({"name": "A", "nim": "12ab", "email": "a@student.telkomuniversity.ac.id", "password": "rahasia123"}, "NIM harus 10–12 digit angka"),
    ({"name": "A", "nim": "103012440099", "email": "a@gmail.com", "password": "rahasia123"}, "Gunakan email @student.telkomuniversity.ac.id"),
    ({"name": "A", "nim": "103012440099", "email": "a@student.telkomuniversity.ac.id", "password": "short"}, "Password minimal 8 karakter"),
    ({"name": "A", "nim": "103012440008", "email": "x@student.telkomuniversity.ac.id", "password": "rahasia123"}, "NIM sudah terdaftar"),
])
def test_register_rejects_bad_input(body, message):
    r = client.post("/api/auth/register", json=body)
    assert r.status_code in (409, 422)
    assert r.json() == {"message": message}


def test_login_wrong_password_and_wrong_role():
    r = client.post("/api/auth/login", json={"userId": "103012440008", "password": "nope", "role": "praktikan"})
    assert r.status_code == 401
    r = client.post("/api/auth/login", json={"userId": "103012440008", "password": SEED_PASSWORD, "role": "asprak"})
    assert r.status_code == 403 and "Praktikan" in r.json()["message"]


def test_routes_need_a_token_and_logout_ends_it():
    assert client.get("/api/sessions/active").status_code == 401
    h = login("RZP", "asprak")
    assert client.get("/api/auth/me", headers=h).json()["name"] == "Rizky Pratama"
    client.post("/api/auth/logout", headers=h)
    assert client.get("/api/auth/me", headers=h).status_code == 401


# ───────────── praktikan: raise hand ─────────────

def test_raise_hand_cancel_and_queue_position():
    h = login("103012440008", "praktikan")
    t = client.post("/api/queue", json={"studentId": BUDI}, headers=h).json()
    assert t["position"] == 3 and t["seat"] == "PC-08"  # Anisa and Citra are ahead
    # raising twice keeps one ticket
    assert client.post("/api/queue", json={"studentId": BUDI}, headers=h).json()["id"] == t["id"]
    assert client.get(f"/api/queue/student/{BUDI}", headers=h).json()["id"] == t["id"]
    assert client.delete(f"/api/queue/{t['id']}", headers=h).status_code == 200
    assert client.get(f"/api/queue/student/{BUDI}", headers=h).json() is None


def test_students_only_see_seats_not_names_of_others():
    h = login("103012440008", "praktikan")
    rows = client.get("/api/queue?asprakId=u-rzp", headers=h).json()
    assert [r["studentName"] for r in rows] == ["—", "—"]
    assert [r["seat"] for r in rows] == ["PC-04", "PC-05"]


def test_student_cannot_act_for_someone_else():
    h = login("103012440008", "praktikan")
    assert client.post("/api/queue", json={"studentId": "s-103012440001"}, headers=h).status_code == 403
    assert client.delete("/api/queue/t-1", headers=h).status_code == 403
    assert client.post("/api/queue/t-1/resolve", headers=h).status_code == 403


# ───────────── asprak ─────────────

def test_asprak_resolves_own_ticket_only():
    h = login("RZP", "asprak")
    assert client.post("/api/queue/t-3/resolve", headers=h).status_code == 403  # Dewi's ticket
    assert client.post("/api/queue/t-1/resolve", headers=h).status_code == 200
    queue = client.get("/api/queue?asprakId=u-rzp", headers=h).json()
    assert [(q["studentName"], q["position"]) for q in queue] == [("Citra Lestari", 1)]


def test_asprak_roster_crud():
    h = login("RZP", "asprak")
    r = client.post("/api/students", json={"nim": "103012440077", "name": "Yoga Pratama"}, headers=h)
    assert r.status_code == 201 and r.json()["asprakId"] == "u-rzp"
    sid = r.json()["id"]
    assert client.patch(f"/api/students/{sid}", json={"name": "Yoga P."}, headers=h).json()["name"] == "Yoga P."
    assert len(client.get("/api/students?asprakId=u-rzp", headers=h).json()) == 7
    assert client.delete(f"/api/students/{sid}", headers=h).status_code == 200
    # another group's student is off limits
    assert client.patch("/api/students/s-103012440018", json={"name": "X"}, headers=h).status_code == 403


def test_seat_layout_is_five_columns_of_ten_with_seats_1_and_2_disabled():
    h = login("RZP", "asprak")
    seats = client.get("/api/seats", headers=h).json()
    assert len(seats) == 50
    assert [s["code"] for s in seats if s["disabled"]] == ["PC-01", "PC-02"]
    by = {s["code"]: s for s in seats}
    assert (by["PC-10"]["col"], by["PC-10"]["row"], by["PC-10"]["jalur"]) == (0, 9, "Kolom 1")
    assert (by["PC-11"]["col"], by["PC-11"]["row"], by["PC-11"]["jalur"]) == (1, 0, "Kolom 2")
    assert by["PC-50"]["jalur"] == "Kolom 5"
    # a disabled seat cannot be given to a student
    assert client.patch(f"/api/students/{BUDI}", json={"seat": "PC-01"}, headers=login("ASLAB01", "aslab")).status_code == 422


def test_generate_seats_keeps_group_together_in_one_column():
    h = login("RZP", "asprak")
    r = client.post("/api/seats/generate", json={"asprakId": "u-rzp"}, headers=h)
    assert r.status_code == 201 and r.json()["assigned"] == 6
    seats = {s["code"]: s for s in r.json()["seats"]}
    mine = sorted(c for c, s in seats.items() if s["student"] and s["student"]["asprakId"] == "u-rzp")
    assert len(mine) == 6 and len(set(mine)) == 6
    assert len({seats[c]["col"] for c in mine}) == 1  # one column
    assert not any(seats[c]["disabled"] for c in mine)  # never seats 1 or 2
    # no seat is shared with another group
    taken = [s["code"] for s in seats.values() if s["student"]]
    assert len(taken) == len(set(taken)) == 16
    # an asprak cannot seat someone else's group
    assert client.post("/api/seats/generate", json={"asprakId": "u-dwa"}, headers=h).status_code == 403


# ───────────── Asst. Lab ─────────────

def test_aslab_stats_reassign_and_groups():
    h = login("ASLAB01", "aslab")
    assert client.get("/api/stats", headers=h).json() == {"present": 16, "activeTickets": 3, "aspraksOnDuty": 3, "seatsTotal": 48}
    t = client.patch("/api/queue/t-1", json={"asprakId": "u-fjn"}, headers=h).json()
    assert t["asprakName"] == "Fajar Nugroho" and t["position"] == 1
    s = client.patch(f"/api/students/{BUDI}", json={"asprakId": "u-dwa"}, headers=h).json()
    assert s["asprakId"] == "u-dwa"


def test_aslab_session_crud_and_single_active():
    h = login("ASLAB01", "aslab")
    s = client.post("/api/sessions", json={"course": "Jaringan Komputer", "className": "IF-48-03", "lab": "Lab Informatika", "durationMin": 90}, headers=h).json()
    assert s["endsAt"] - s["startedAt"] == 90 * 60_000
    client.patch(f"/api/sessions/{s['id']}", json={"active": True}, headers=h)
    assert client.get("/api/sessions/active", headers=h).json()["id"] == s["id"]
    assert sum(x["active"] for x in client.get("/api/sessions", headers=h).json()) == 1
    assert client.delete(f"/api/sessions/{s['id']}", headers=h).status_code == 200
    # only Asst. Lab manages sessions
    assert client.post("/api/sessions", json={"course": "X", "className": "Y", "lab": "Z"}, headers=login("RZP", "asprak")).status_code == 403


def test_unknown_route_and_bad_body_use_message_shape():
    h = login("ASLAB01", "aslab")
    assert client.get("/api/nope", headers=h).json() == {"message": "Route tidak ada"}
    r = client.post("/api/sessions", json={"durationMin": "abc"}, headers=h)
    assert r.status_code == 422 and "message" in r.json()
