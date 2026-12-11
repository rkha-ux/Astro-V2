<p align="center">
  <img src="public/logo-if.png" alt="Informatics lab logo" width="72" height="72">
</p>

<h1 align="center">Asprak Queue &amp; Seat Gen</h1>

<p align="center">
  A help queue and automatic seat generator for Informatics practicum sessions at Telkom University.
</p>

During a timed practicum, students (*praktikan*) raise a hand from their PC with one click instead of waving
across the room. Their practicum assistant (*Asprak*) sees who is waiting, in the order they asked, and where they
sit on the lab's floor plan. The lab assistant (*Asst. Lab*) watches the whole room, moves tickets between
assistants and manages sessions and groups. Seats for each group are generated automatically, close to the
assistant's desk.

![Asprak dashboard: student roster, seat map and the live FIFO queue](docs/screenshots/dashboard-asprak.jpg)

## What each role can do

| Role | Screen | Main actions |
|---|---|---|
| **Praktikan** (student) | `/dashboard/praktikan` | See the active session and its countdown, their PC and the route to it from the door, **RAISE HAND** to join the queue, watch their position and wait time, cancel the call |
| **Asprak** (practicum assistant) | `/dashboard/asprak` | Manage their group (add, edit, delete students), **Generate Kursi Otomatis** (seat the group in one block), see raised hands on the floor plan, resolve tickets in FIFO order |
| **Asst. Lab** (lab assistant) | `/dashboard/aslab` | Room overview (students present, active tickets, assistants on duty), global floor plan, reassign tickets to another Asprak, create/edit/activate/delete sessions, assign students to assistants |
| Everyone | `/register`, `/login` | Register with a campus email, sign in with a role |

## Screenshots

| Login | Register |
|---|---|
| ![Login](docs/screenshots/login.jpg) | ![Register](docs/screenshots/register.jpg) |

| Praktikan dashboard | Asst. Lab dashboard |
|---|---|
| ![Praktikan dashboard with the RAISE HAND button](docs/screenshots/dashboard-praktikan.jpg) | ![Asst. Lab dashboard with room stats and the global floor plan](docs/screenshots/dashboard-aslab.jpg) |

<p>
  <img src="docs/screenshots/dashboard-asprak-mobile.jpg" alt="Asprak dashboard on a phone (390 px)" width="260" align="right">
</p>

**On a phone** every screen becomes one column, every button is at least 44 px tall, and the roster table
moves each NIM under the name so nothing scrolls sideways (right: the Asprak dashboard at 390 px).

The screens are also available as editable frames in
[Figma](https://www.figma.com/design/Om6bxu4CKMu0ZxPQTHFt5y).

<br clear="right">

## Tech stack

| Part | Technology |
|---|---|
| Frontend | [Astro](https://astro.build) + React islands, Tailwind CSS v4, TypeScript |
| Backend | Python [FastAPI](https://fastapi.tiangolo.com) with an in-memory JSON/dict store |
| Communication | HTTP, JSON REST, `fetch` on the frontend, `Authorization: Bearer <token>` |
| Tests | pytest + FastAPI TestClient (17 tests over HTTP) |

```
Browser (Astro + React)  ── HTTP / JSON ──▶  FastAPI  ──▶  in-memory dict
   localhost:4321                         localhost:8000/api   (users, sessions, tickets, tokens)
```

## Project structure

```
.
├── src/
│   ├── pages/                 routes: /login, /register, /dashboard/{praktikan,asprak,aslab}
│   ├── components/views/      one React screen per route
│   ├── components/ui/         shared pieces: buttons, fields, SeatMap, Timer, AppShell
│   ├── lib/api.ts             the HTTP client every screen uses
│   ├── lib/mock-server.ts     in-browser mock with the same routes (used when no backend URL is set)
│   └── styles/global.css      design tokens (colours, fonts, radii)
├── backend/
│   ├── app/main.py            FastAPI app, CORS, error format
│   ├── app/routers/           auth, sessions, students & seats, queue
│   ├── app/store.py           the in-memory store, seed data and seat generator
│   └── tests/test_api.py      API tests
├── public/logo-if.png
└── docs/screenshots/
```

## Getting started

You need **Node.js 22+** and **Python 3.11+**. Run the backend and the frontend in two terminals.

**1. Backend**

```bash
cd backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt        # macOS/Linux: .venv/bin/python
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8000
```

The API runs at http://localhost:8000/api, with interactive docs at http://localhost:8000/docs.

**2. Frontend** (from the repo root)

```bash
npm install
cp .env.example .env            # Windows PowerShell: copy .env.example .env
npm run dev
```

Open http://localhost:4321. The `.env` file points the frontend at the backend
(`PUBLIC_API_URL=http://localhost:8000/api`). Leave that value empty and the frontend uses the in-browser mock
instead, so the UI also runs without Python.

**Tests**

```bash
cd backend
.venv/Scripts/python -m pip install -r requirements-dev.txt
.venv/Scripts/python -m pytest
```

## Demo accounts

The backend (and the mock) start with demo data: one active session, 16 students in three groups, and three raised
hands. All demo accounts share one password, `SEED_PASSWORD` in [`backend/app/store.py`](backend/app/store.py).
On the login page, **Isi akun demo** fills in the account for the selected role.

| Role | User ID | Name |
|---|---|---|
| Praktikan | `103012440008` | Budi Santoso (PC-08) |
| Asprak | `RZP` · `DWA` · `FJN` | Rizky Pratama · Dewi Anggraini · Fajar Nugroho |
| Asst. Lab | `ASLAB01` | Sari Wulandari |

All data lives in memory, so it resets, sign-ins included, whenever the backend restarts.
`POST /api/dev/reset` restores the demo data without a restart (turn it off with `ENABLE_RESET=0`).
To hide the demo button, set `PUBLIC_SHOW_DEMO=false` in `.env`.

## API

All routes are under `/api`. Errors always come back as `{"message": "..."}` in Indonesian, which the UI shows as-is.
Everything except register, login and health needs the `Authorization: Bearer <token>` header from `/auth/login`.

| Method & path | Who may call it | What it does |
|---|---|---|
| `POST /auth/register` | anyone | Create a praktikan account (campus email, NIM of 10–12 digits, password of 8+ characters) |
| `POST /auth/login` | anyone | `{userId, password, role}` → `{token, user}` |
| `POST /auth/logout` · `GET /auth/me` | signed in | Revoke the token · current user |
| `GET /users/:id` · `GET /aspraks` | signed in | One user · all assistants |
| `GET /sessions` · `GET /sessions/active` | signed in | All sessions · the active one |
| `POST /sessions` · `PATCH /sessions/:id` · `DELETE /sessions/:id` | Asst. Lab | Session CRUD; `{active: true}` makes it the only active session |
| `GET /students?asprakId=` | Asprak, Asst. Lab | Roster |
| `POST /students` · `PATCH /students/:id` · `DELETE /students/:id` | Asprak (own group), Asst. Lab | Roster CRUD; only Asst. Lab changes `asprakId` |
| `GET /seats` | signed in | The 50-seat map (5 columns of 10, seats 1 and 2 unused) with who sits where and raised hands |
| `POST /seats/generate {asprakId}` | Asprak (own group), Asst. Lab | Seat a group in one block near the assistant's desk |
| `GET /queue?asprakId=` | signed in | FIFO queue with positions (students see other students by PC only) |
| `GET /queue/student/:id` | that student, staff | The student's open ticket, or `null` |
| `POST /queue {studentId}` | that student, staff | Raise a hand (one open ticket per student) |
| `DELETE /queue/:id` | ticket owner, staff | Cancel the call |
| `POST /queue/:id/resolve` | its Asprak, Asst. Lab | Mark as helped |
| `PATCH /queue/:id {asprakId}` | Asst. Lab | Reassign to another Asprak |
| `GET /stats` | signed in | Students present, active tickets, assistants on duty |
| `GET /health` · `POST /dev/reset` | anyone | Health check · restore demo data |

Passwords are stored as PBKDF2-SHA256 hashes; tokens are random and kept in memory.

## Design

The visual system is taken from the lab's IF logo. Tokens live in [`src/styles/global.css`](src/styles/global.css).

- **Indigo `#3E4C95`** (the logo's letters): actions, links, focus rings, and *yours*: your seat, your students.
- **Marigold `#F5B10B`**: a raised hand. It is the only warm colour on the page, so a hand up is seen first.
- Cool off-white background `#F4F5F9`, white surfaces, indigo-black text `#161A2E`, muted text `#565C78` (4.5:1 contrast or better).
- **Poppins** across the app (live timers keep a fixed width per digit); the landing page uses **Google Sans**.
- One primary button (indigo) and one secondary (white, outlined); every control is 44 px tall on a phone.
