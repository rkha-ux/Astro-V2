/**
 * In-memory JSON/dict backend that answers REST calls exactly like the real
 * service would (same paths, same JSON, same status codes).
 *
 * The dict lives in memory and is mirrored to localStorage, so several tabs
 * (praktikan / asprak / aslab) share one "server" and see each other's changes.
 *
 * Seed accounts all use the password in SEED_PASSWORD (see README).
 */
import type { AuthPayload, Role, Seat, Session, Stats, Ticket, User } from './types';
import { DISABLED_SEATS, LAB_SEATS, seatCode, seatPos } from './types';

const usableSeatCodes = () =>
  Array.from({ length: LAB_SEATS }, (_, i) => i + 1).filter((n) => !DISABLED_SEATS.includes(n)).map(seatCode);

const STORE_KEY = 'aqsg.mockdb.v2'; // v2: 50-seat layout
export const SEED_PASSWORD = 'praktikum';

interface TicketRow {
  id: string;
  studentId: string;
  asprakId: string;
  createdAt: number;
  status: 'waiting' | 'resolved' | 'cancelled';
  closedAt?: number;
}
interface UserRow extends User {
  password: string;
}
interface DB {
  users: Record<string, UserRow>;
  sessions: Record<string, Session>;
  tickets: Record<string, TicketRow>;
  seq: number;
}

/* ───────────────────────── seed ───────────────────────── */

function seed(): DB {
  const now = Date.now();
  const users: Record<string, UserRow> = {};
  const add = (u: Omit<UserRow, 'password'>) => (users[u.id] = { ...u, password: SEED_PASSWORD });

  add({ id: 'u-rzp', role: 'asprak', name: 'Rizky Pratama', nim: 'RZP', email: 'rizky@lab.example' });
  add({ id: 'u-dwa', role: 'asprak', name: 'Dewi Anggraini', nim: 'DWA', email: 'dewi@lab.example' });
  add({ id: 'u-fjn', role: 'asprak', name: 'Fajar Nugroho', nim: 'FJN', email: 'fajar@lab.example' });
  add({ id: 'u-aslab', role: 'aslab', name: 'Sari Wulandari', nim: 'ASLAB01', email: 'aslab@lab.example' });

  const students: [string, string, string, number][] = [
    // name, nim suffix, asprak, seat (each group in one column; seats 1 and 2 stay empty)
    ['Dimas Prasetyo', '01', 'u-rzp', 3],
    ['Anisa Rahma', '02', 'u-rzp', 4],
    ['Citra Lestari', '05', 'u-rzp', 5],
    ['Eka Putri Ayu', '07', 'u-rzp', 7],
    ['Budi Santoso', '08', 'u-rzp', 8],
    ['Farhan Hakim', '09', 'u-rzp', 9],
    ['Gilang Ramadhan', '14', 'u-dwa', 11],
    ['Hana Safitri', '15', 'u-dwa', 12],
    ['Indra Wijaya', '16', 'u-dwa', 13],
    ['Joko Susilo', '17', 'u-dwa', 15],
    ['Kirana Ayu', '18', 'u-dwa', 16],
    ['Laras Sekar', '21', 'u-fjn', 21],
    ['Made Surya', '22', 'u-fjn', 22],
    ['Nadia Putri', '23', 'u-fjn', 24],
    ['Oki Saputra', '24', 'u-fjn', 25],
    ['Putu Arya', '25', 'u-fjn', 26],
  ];
  for (const [name, suf, asprakId, seat] of students) {
    const nim = `1030124400${suf}`;
    add({
      id: `s-${nim}`,
      role: 'praktikan',
      name,
      nim,
      email: `${name.split(' ')[0].toLowerCase()}@student.telkomuniversity.ac.id`,
      asprakId,
      seat: seatCode(seat),
    });
  }

  const sessions: Record<string, Session> = {
    'ses-1': {
      id: 'ses-1',
      course: 'Sistem Operasi',
      className: 'IF-48-INT',
      lab: 'Lab Informatika',
      startedAt: now - (2 * 3600 - (1 * 3600 + 42 * 60 + 15)) * 1000,
      endsAt: now + (1 * 3600 + 42 * 60 + 15) * 1000,
      active: true,
    },
    'ses-2': {
      id: 'ses-2',
      course: 'Struktur Data',
      className: 'IF-48-02',
      lab: 'Lab Informatika',
      startedAt: now + 3 * 3600 * 1000,
      endsAt: now + 5 * 3600 * 1000,
      active: false,
    },
  };

  const tickets: Record<string, TicketRow> = {
    't-1': { id: 't-1', studentId: 's-103012440002', asprakId: 'u-rzp', createdAt: now - 7 * 60_000, status: 'waiting' },
    't-2': { id: 't-2', studentId: 's-103012440005', asprakId: 'u-rzp', createdAt: now - 4 * 60_000 - 30_000, status: 'waiting' },
    't-3': { id: 't-3', studentId: 's-103012440018', asprakId: 'u-dwa', createdAt: now - 2 * 60_000 - 10_000, status: 'waiting' },
  };

  return { users, sessions, tickets, seq: 100 };
}

/* ─────────────────────── persistence ─────────────────────── */

let memory: DB | null = null;

function load(): DB {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORE_KEY) : null;
    if (raw) {
      memory = repairSeed(JSON.parse(raw) as DB);
      return memory;
    }
  } catch {
    /* storage blocked: keep the in-memory copy */
  }
  if (!memory) memory = seed();
  return memory;
}
/**
 * A browser can hold a store from an older build, or one where a demo account was
 * edited or deleted. Put the seed accounts back so the demo logins always work;
 * everything else (registered students, tickets, sessions) is kept.
 */
function repairSeed(db: DB): DB {
  if (!db || typeof db !== 'object' || !db.users || !db.sessions || !db.tickets) return seed();
  const fresh = seed();
  let changed = false;
  for (const [id, u] of Object.entries(fresh.users)) {
    const cur = db.users[id];
    if (!cur) {
      db.users[id] = u;
      changed = true;
    } else if (cur.password !== SEED_PASSWORD || cur.nim !== u.nim || cur.role !== u.role) {
      db.users[id] = { ...cur, nim: u.nim, role: u.role, password: SEED_PASSWORD };
      changed = true;
    }
  }
  if (!Object.values(db.sessions).length) {
    db.sessions = fresh.sessions;
    changed = true;
  }
  if (changed) save(db);
  return db;
}

function save(db: DB) {
  memory = db;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {
    /* private mode etc. — memory copy still works for this tab */
  }
}
export function resetMockDb() {
  memory = seed();
  save(memory);
}

/* ───────────────────────── helpers ───────────────────────── */

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
const nextId = (db: DB, p: string) => `${p}-${++db.seq}`;
const pub = ({ password: _p, ...u }: UserRow): User => u;
const students = (db: DB) => Object.values(db.users).filter((u) => u.role === 'praktikan');
const aspraks = (db: DB) => Object.values(db.users).filter((u) => u.role === 'asprak');
const waiting = (db: DB) =>
  Object.values(db.tickets)
    .filter((t) => t.status === 'waiting')
    .sort((a, b) => a.createdAt - b.createdAt);

function enrich(db: DB, t: TicketRow): Ticket {
  const s = db.users[t.studentId];
  const a = db.users[t.asprakId];
  const mine = waiting(db).filter((x) => x.asprakId === t.asprakId);
  return {
    id: t.id,
    studentId: t.studentId,
    studentName: s?.name ?? '—',
    nim: s?.nim ?? '—',
    seat: s?.seat ?? null,
    asprakId: t.asprakId,
    asprakName: a?.name ?? '—',
    asprakCode: a?.nim ?? '—',
    createdAt: t.createdAt,
    position: mine.findIndex((x) => x.id === t.id) + 1,
  };
}

function seats(db: DB): Seat[] {
  const bySeat = new Map(students(db).filter((s) => s.seat).map((s) => [s.seat!, s]));
  const raisedBy = new Map(waiting(db).map((t) => [t.studentId, enrich(db, t).position]));
  return Array.from({ length: LAB_SEATS }, (_, i) => {
    const code = seatCode(i + 1);
    const { row, col, jalur, disabled } = seatPos(code);
    const s = bySeat.get(code);
    return {
      code,
      index: i + 1,
      row,
      col,
      jalur,
      disabled,
      student: s ? { id: s.id, name: s.name, nim: s.nim, asprakId: s.asprakId ?? null, asprakCode: (s.asprakId && db.users[s.asprakId]?.nim) || null } : null,
      raised: s ? raisedBy.get(s.id) ?? null : null,
    };
  });
}

function requireText(v: unknown, label: string) {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(422, `${label} wajib diisi`);
  return v.trim();
}

/** Compare two scores item by item: the first difference decides. */
function compareScores(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Seat generator: seats one asprak's group together. Picks the run of free seats that spans
 *  the fewest columns, then the tightest numbers, then the lowest numbers. Seats 1 and 2 are never used. */
function generateSeats(db: DB, asprakId: string) {
  const group = students(db)
    .filter((s) => s.asprakId === asprakId)
    .sort((a, b) => a.nim.localeCompare(b.nim));
  if (!group.length) throw new HttpError(409, 'Belum ada praktikan di kelompok ini');
  const takenByOthers = students(db).filter((s) => s.asprakId !== asprakId && s.seat).length;
  if (group.length > usableSeatCodes().length - takenByOthers) throw new HttpError(409, 'Kursi kosong tidak cukup untuk semua praktikan');
  for (const s of group) s.seat = null;
  const taken = new Set(students(db).map((s) => s.seat).filter(Boolean) as string[]);
  const free = usableSeatCodes().filter((c) => !taken.has(c));

  let best: string[] = free.slice(0, group.length);
  let bestScore: number[] | null = null;
  for (let start = 0; start + group.length <= free.length; start++) {
    const block = free.slice(start, start + group.length);
    const pos = block.map(seatPos);
    const score = [new Set(pos.map((p) => p.col)).size, pos[pos.length - 1].index - pos[0].index, pos[0].index];
    if (!bestScore || compareScores(score, bestScore) < 0) {
      bestScore = score;
      best = block;
    }
  }
  group.forEach((s, i) => (s.seat = best[i] ?? null));
  return group.length;
}

/* ───────────────────────── router ───────────────────────── */

type Handler = (ctx: { db: DB; params: string[]; body: any; query: URLSearchParams }) => unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp('^' + pattern.replace(/:\w+/g, '([^/]+)') + '$'), h]);

on('POST', '/auth/register', ({ db, body }) => {
  const name = requireText(body.name, 'Nama lengkap');
  const nim = requireText(body.nim, 'NIM');
  const email = requireText(body.email, 'Email').toLowerCase();
  const password = requireText(body.password, 'Password');
  if (!/^\d{10,12}$/.test(nim)) throw new HttpError(422, 'NIM harus 10–12 digit angka');
  if (!email.endsWith('@student.telkomuniversity.ac.id')) throw new HttpError(422, 'Gunakan email @student.telkomuniversity.ac.id');
  if (password.length < 8) throw new HttpError(422, 'Password minimal 8 karakter');
  if (Object.values(db.users).some((u) => u.nim === nim)) throw new HttpError(409, 'NIM sudah terdaftar');
  const id = `s-${nim}`;
  db.users[id] = { id, role: 'praktikan', name, nim, email, password, asprakId: null, seat: null };
  return { user: pub(db.users[id]) };
});

on('POST', '/auth/login', ({ db, body }): AuthPayload => {
  const login = requireText(body.userId, 'User ID / NIM').toUpperCase();
  const role = body.role as Role;
  const u = Object.values(db.users).find((x) => x.nim.toUpperCase() === login || x.email?.toUpperCase() === login);
  if (!u || u.password !== body.password) throw new HttpError(401, 'User ID atau password salah');
  if (u.role !== role) throw new HttpError(403, `Akun ini terdaftar sebagai ${u.role === 'aslab' ? 'Asst. Lab' : u.role === 'asprak' ? 'Asprak' : 'Praktikan'}`);
  return { token: `mock.${u.id}.${Date.now()}`, user: pub(u) };
});

on('POST', '/auth/logout', () => ({ ok: true }));

on('GET', '/users/:id', ({ db, params }) => {
  const u = db.users[params[0]];
  if (!u) throw new HttpError(404, 'Pengguna tidak ditemukan');
  return pub(u);
});

on('GET', '/sessions', ({ db }) => Object.values(db.sessions).sort((a, b) => a.startedAt - b.startedAt));
on('GET', '/sessions/active', ({ db }) => {
  const s = Object.values(db.sessions).find((x) => x.active);
  if (!s) throw new HttpError(404, 'Tidak ada sesi aktif');
  return s;
});
on('POST', '/sessions', ({ db, body }) => {
  const id = nextId(db, 'ses');
  const startedAt = Number(body.startedAt) || Date.now();
  const durationMin = Number(body.durationMin) || 120;
  db.sessions[id] = {
    id,
    course: requireText(body.course, 'Mata kuliah'),
    className: requireText(body.className, 'Kelas'),
    lab: requireText(body.lab, 'Ruang lab'),
    startedAt,
    endsAt: startedAt + durationMin * 60_000,
    active: false,
  };
  return db.sessions[id];
});
on('PATCH', '/sessions/:id', ({ db, params, body }) => {
  const s = db.sessions[params[0]];
  if (!s) throw new HttpError(404, 'Sesi tidak ditemukan');
  if (body.active === true) for (const x of Object.values(db.sessions)) x.active = false;
  Object.assign(s, {
    course: body.course ?? s.course,
    className: body.className ?? s.className,
    lab: body.lab ?? s.lab,
    active: body.active ?? s.active,
  });
  if (body.durationMin) s.endsAt = s.startedAt + Number(body.durationMin) * 60_000;
  return s;
});
on('DELETE', '/sessions/:id', ({ db, params }) => {
  if (!db.sessions[params[0]]) throw new HttpError(404, 'Sesi tidak ditemukan');
  delete db.sessions[params[0]];
  return { ok: true };
});

on('GET', '/aspraks', ({ db }) => aspraks(db).map(pub));

on('GET', '/students', ({ db, query }) => {
  const a = query.get('asprakId');
  return students(db)
    .filter((s) => !a || s.asprakId === a)
    .sort((x, y) => x.nim.localeCompare(y.nim))
    .map(pub);
});
on('POST', '/students', ({ db, body }) => {
  const nim = requireText(body.nim, 'NIM');
  const name = requireText(body.name, 'Nama');
  if (!/^\d{10,12}$/.test(nim)) throw new HttpError(422, 'NIM harus 10–12 digit angka');
  if (Object.values(db.users).some((u) => u.nim === nim)) throw new HttpError(409, 'NIM sudah terdaftar');
  const id = `s-${nim}`;
  db.users[id] = {
    id, role: 'praktikan', name, nim, password: SEED_PASSWORD,
    email: `${nim}@student.telkomuniversity.ac.id`, asprakId: body.asprakId ?? null, seat: null,
  };
  return pub(db.users[id]);
});
on('PATCH', '/students/:id', ({ db, params, body }) => {
  const s = db.users[params[0]];
  if (!s || s.role !== 'praktikan') throw new HttpError(404, 'Praktikan tidak ditemukan');
  if (body.nim !== undefined) {
    const nim = requireText(body.nim, 'NIM');
    if (!/^\d{10,12}$/.test(nim)) throw new HttpError(422, 'NIM harus 10–12 digit angka');
    if (Object.values(db.users).some((u) => u.nim === nim && u.id !== s.id)) throw new HttpError(409, 'NIM sudah dipakai');
    s.nim = nim;
  }
  if (body.name !== undefined) s.name = requireText(body.name, 'Nama');
  if (body.asprakId !== undefined) {
    s.asprakId = body.asprakId || null;
    // open tickets follow the student to the new asprak
    for (const t of waiting(db)) if (t.studentId === s.id && s.asprakId) t.asprakId = s.asprakId;
  }
  if (body.seat !== undefined) {
    if (body.seat && !usableSeatCodes().includes(body.seat)) throw new HttpError(422, `${body.seat} tidak bisa dipakai`);
    if (body.seat && students(db).some((o) => o.seat === body.seat && o.id !== s.id)) throw new HttpError(409, `${body.seat} sudah terisi`);
    s.seat = body.seat || null;
  }
  return pub(s);
});
on('DELETE', '/students/:id', ({ db, params }) => {
  const s = db.users[params[0]];
  if (!s || s.role !== 'praktikan') throw new HttpError(404, 'Praktikan tidak ditemukan');
  for (const t of waiting(db)) if (t.studentId === s.id) t.status = 'cancelled';
  delete db.users[s.id];
  return { ok: true };
});

on('GET', '/seats', ({ db }) => seats(db));
on('POST', '/seats/generate', ({ db, body }) => {
  const asprakId = requireText(body.asprakId, 'Asprak');
  const count = generateSeats(db, asprakId);
  return { assigned: count, seats: seats(db) };
});

on('GET', '/queue', ({ db, query }) => {
  const a = query.get('asprakId');
  return waiting(db)
    .filter((t) => !a || t.asprakId === a)
    .map((t) => enrich(db, t));
});
on('POST', '/queue', ({ db, body }) => {
  const s = db.users[requireText(body.studentId, 'Praktikan')];
  if (!s || s.role !== 'praktikan') throw new HttpError(404, 'Praktikan tidak ditemukan');
  if (!s.asprakId) throw new HttpError(409, 'Kamu belum punya Asprak. Hubungi Asst. Lab.');
  const open = waiting(db).find((t) => t.studentId === s.id);
  if (open) return enrich(db, open);
  const id = nextId(db, 't');
  db.tickets[id] = { id, studentId: s.id, asprakId: s.asprakId, createdAt: Date.now(), status: 'waiting' };
  return enrich(db, db.tickets[id]);
});
on('GET', '/queue/student/:id', ({ db, params }) => {
  const t = waiting(db).find((x) => x.studentId === params[0]);
  return t ? enrich(db, t) : null;
});
on('POST', '/queue/:id/resolve', ({ db, params }) => {
  const t = db.tickets[params[0]];
  if (!t || t.status !== 'waiting') throw new HttpError(404, 'Tiket tidak aktif');
  t.status = 'resolved';
  t.closedAt = Date.now();
  return { ok: true };
});
on('DELETE', '/queue/:id', ({ db, params }) => {
  const t = db.tickets[params[0]];
  if (!t || t.status !== 'waiting') throw new HttpError(404, 'Tiket tidak aktif');
  t.status = 'cancelled';
  t.closedAt = Date.now();
  return { ok: true };
});
on('PATCH', '/queue/:id', ({ db, params, body }) => {
  const t = db.tickets[params[0]];
  if (!t || t.status !== 'waiting') throw new HttpError(404, 'Tiket tidak aktif');
  const a = db.users[requireText(body.asprakId, 'Asprak')];
  if (!a || a.role !== 'asprak') throw new HttpError(404, 'Asprak tidak ditemukan');
  t.asprakId = a.id;
  return enrich(db, t);
});

on('GET', '/stats', ({ db }): Stats => ({
  present: students(db).filter((s) => s.seat).length,
  activeTickets: waiting(db).length,
  aspraksOnDuty: aspraks(db).length,
  seatsTotal: usableSeatCodes().length,
}));

/* ───────────────────── fetch-compatible entry ───────────────────── */

const json = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/** Drop-in for window.fetch against the mock backend. */
export async function mockFetch(url: string, init: RequestInit = {}): Promise<Response> {
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 120)); // network feel
  const u = new URL(url, 'http://mock.local');
  const method = (init.method ?? 'GET').toUpperCase();
  const path = u.pathname.replace(/^\/api/, '');
  const body = init.body ? JSON.parse(String(init.body)) : {};
  for (const [m, re, h] of routes) {
    const match = m === method && path.match(re);
    if (!match) continue;
    const db = load();
    try {
      const out = h({ db, params: match.slice(1).map(decodeURIComponent), body, query: u.searchParams });
      if (method !== 'GET') save(db);
      return json(method === 'POST' ? 201 : 200, out);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { message: e.message });
      return json(500, { message: 'Terjadi kesalahan server' });
    }
  }
  return json(404, { message: `Route ${method} ${path} tidak ada` });
}
