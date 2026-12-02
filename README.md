# Asprak Queue & Seat Gen — frontend

Practicum help queue and automatic seat generator for the Informatics lab (Lab 3.2).
Astro + React islands + Tailwind CSS v4.

```
npm install
npm run dev        # http://localhost:4321
npm run build      # static output in dist/
```

## Screens

| Route | Who | What |
|---|---|---|
| `/register` | Praktikan | Create an account (campus email only) |
| `/login` | Everyone | Sign in with a role: Praktikan / Asprak / Asst. Lab |
| `/dashboard/praktikan` | Praktikan | Session + countdown, seat and route, RAISE HAND → queue position, wait timer, cancel |
| `/dashboard/asprak` | Asprak | Group roster CRUD, Generate Kursi Otomatis, floor plan, live FIFO queue with resolve |
| `/dashboard/aslab` | Asst. Lab | Room KPIs, global floor plan, global queue with reassign, sessions CRUD, student→asprak groups |

## Backend / mock

All screens call `src/lib/api.ts`, which uses plain REST over `fetch`:

- **`PUBLIC_API_URL` set** (e.g. in `.env`: `PUBLIC_API_URL=http://localhost:8000/api`) → real backend.
- **Not set** → the same requests go to `src/lib/mock-server.ts`, an in-memory dict mirrored to
  `localStorage`. Open the praktikan and asprak dashboards in two tabs: a raised hand shows up on the
  asprak side within ~2 s. To reset the mock data, clear the site's localStorage key `aqsg.mockdb.v1`.

Endpoints the frontend expects (the mock implements them all):

```
POST   /auth/register            POST /auth/login           GET /users/:id
GET    /sessions                 GET  /sessions/active      POST /sessions
PATCH  /sessions/:id             DELETE /sessions/:id
GET    /aspraks
GET    /students?asprakId=       POST /students             PATCH /students/:id   DELETE /students/:id
GET    /seats                    POST /seats/generate {asprakId}
GET    /queue?asprakId=          POST /queue {studentId}    GET /queue/student/:id
POST   /queue/:id/resolve        DELETE /queue/:id          PATCH /queue/:id {asprakId}
GET    /stats
```

Seed accounts (mock only; the password is `SEED_PASSWORD` in `src/lib/mock-server.ts`, and
the login page has an "Isi akun demo" button that fills it in):

- Praktikan: NIM `103012440008` (Budi Santoso, PC-08)
- Asprak: `RZP` (Rizky Pratama), `DWA`, `FJN`
- Asst. Lab: `ASLAB01`

Without signing in, each dashboard falls back to that role's seed account (mock mode only).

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
