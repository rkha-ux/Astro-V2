# Asprak Queue & Seat Gen

Practicum help queue and automatic seat generator for the Informatics lab (Lab 3.2).

- **Frontend** (repo root): Astro + React islands + Tailwind CSS v4.
- **Backend** (`backend/`): Python FastAPI REST API with an in-memory JSON/dict store.
- They talk over **HTTP** (JSON REST, `fetch` on the frontend, `Authorization: Bearer <token>`).

```
Browser (Astro + React)  --HTTP/JSON-->  FastAPI  -->  in-memory dict (users, sessions, tickets, tokens)
     localhost:4321                       localhost:8000/api
```

## Run it

Backend (Python 3.11+):

```
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs (Swagger): http://localhost:8000/docs

Frontend (Node 22+), in a second terminal at the repo root:

```
npm install
copy .env.example .env         # macOS/Linux: cp .env.example .env
npm run dev                    # http://localhost:4321
```

`.env` sets `PUBLIC_API_URL=http://localhost:8000/api`. Leave it empty and the frontend uses an
in-browser mock (`src/lib/mock-server.ts`) with the same routes, so the UI also runs without Python.

Backend tests: `cd backend && pip install -r requirements-dev.txt && pytest` (17 tests over HTTP).

## Screens

| Route | Who | What |
|---|---|---|
| `/register` | Praktikan | Create an account (campus email only) |
| `/login` | Everyone | Sign in with a role: Praktikan / Asprak / Asst. Lab |
| `/dashboard/praktikan` | Praktikan | Session + countdown, seat and route, RAISE HAND → queue position, wait timer, cancel |
| `/dashboard/asprak` | Asprak | Group roster CRUD, Generate Kursi Otomatis, floor plan, live FIFO queue with resolve |
| `/dashboard/aslab` | Asst. Lab | Room KPIs, global floor plan, global queue with reassign, sessions CRUD, student→asprak groups |

## API

All routes are under `/api`. Errors always come back as `{"message": "..."}` (Indonesian, shown in the UI).
Everything except register, login and health needs `Authorization: Bearer <token>` from `/auth/login`.

| Method & path | Who may call it | What it does |
|---|---|---|
| `POST /auth/register` | anyone | Create a praktikan account |
| `POST /auth/login` | anyone | `{userId, password, role}` → `{token, user}` |
| `POST /auth/logout` · `GET /auth/me` | signed in | Revoke the token · current user |
| `GET /users/:id` · `GET /aspraks` | signed in | One user · all aspraks |
| `GET /sessions` · `GET /sessions/active` | signed in | All sessions · the active one |
| `POST /sessions` · `PATCH /sessions/:id` · `DELETE /sessions/:id` | Asst. Lab | Session CRUD; `{active: true}` makes it the only active session |
| `GET /students?asprakId=` | Asprak, Asst. Lab | Roster |
| `POST /students` · `PATCH /students/:id` · `DELETE /students/:id` | Asprak (own group), Asst. Lab | Roster CRUD; only Asst. Lab changes `asprakId` |
| `GET /seats` · `POST /seats/generate {asprakId}` | signed in · Asprak (own group), Asst. Lab | Lab map · seat a group in one block near the assistant desk |
| `GET /queue?asprakId=` | signed in | FIFO queue with positions (students see other students by PC only) |
| `GET /queue/student/:id` | that student, staff | The student's open ticket or `null` |
| `POST /queue {studentId}` | that student, staff | Raise a hand (one open ticket per student) |
| `DELETE /queue/:id` | ticket owner, staff | Cancel the call |
| `POST /queue/:id/resolve` | its Asprak, Asst. Lab | Mark helped |
| `PATCH /queue/:id {asprakId}` | Asst. Lab | Reassign to another Asprak |
| `GET /stats` | signed in | Students present, active tickets, aspraks on duty |
| `GET /health` · `POST /dev/reset` | anyone | Health check · restore demo data (turn off with `ENABLE_RESET=0`) |

Passwords are stored as PBKDF2-SHA256 hashes; tokens are random and kept in memory.
All data, including sign-ins, resets when the backend restarts.

## Demo accounts

Seeded in both the backend and the mock. The password is `SEED_PASSWORD` in `backend/app/store.py`,
and the login page's "Isi akun demo" button fills it in (hide the button with `PUBLIC_SHOW_DEMO=false`).

- Praktikan: NIM `103012440008` (Budi Santoso, PC-08)
- Asprak: `RZP` (Rizky Pratama), `DWA`, `FJN`
- Asst. Lab: `ASLAB01`

In mock mode only, a dashboard opened without signing in falls back to that role's demo account.

## Visual system (from the IF logo)

Tokens live in `src/styles/global.css`.

- **Brand indigo `#3E4C95`** (the logo's letters): actions, links, focus rings, and *yours*: your seat, your students.
  The logo's plum dot stays inside the logo.
- **Marigold `#F5B10B`**: a raised hand. It is the only warm colour, so a hand up is seen first.
- Cool off-white ground `#F4F5F9`, white surfaces, indigo-black ink `#161A2E`; muted text `#565C78` (4.5:1 or better).
- Type: **Hanken Grotesk** for headings and text, **IBM Plex Mono** for PC codes, NIM, timers and queue numbers.
- One primary button (indigo) and one secondary (white, outlined); every control is 44px tall on a phone.
- The real logo file is `public/logo-if.png` (also the favicon).

Design checks use the design-taste-frontend skill's scripts on the built site:
`bash .taste-skill/measure.sh before|after check|shoot|perf`. Results live in `.taste-skill/`,
which is git-ignored and excluded from Tailwind's class scan.
