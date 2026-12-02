/**
 * REST service layer. Every screen talks to the backend through these calls only.
 *
 * - Set PUBLIC_API_URL (e.g. http://localhost:8000/api) to hit the real backend with fetch.
 * - Leave it empty and the same calls go to the in-memory mock (src/lib/mock-server.ts).
 */
import type { AuthPayload, Role, Seat, Session, Stats, Ticket, User } from './types';

const BASE: string = (import.meta.env.PUBLIC_API_URL ?? '').replace(/\/$/, '');
const USE_MOCK = !BASE;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function http<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth.token() ? { Authorization: `Bearer ${auth.token()}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  let res: Response;
  try {
    if (USE_MOCK) {
      const { mockFetch } = await import('./mock-server');
      res = await mockFetch(`/api${path}`, init);
    } else {
      res = await fetch(`${BASE}${path}`, init);
    }
  } catch {
    throw new ApiError(0, 'Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.message ?? `Permintaan gagal (${res.status})`);
  if (method !== 'GET') notify();
  return data as T;
}

/* Cross-island refresh: any successful write pokes every live view. */
const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((l) => l());
}
export function onDataChange(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => e.key?.startsWith('aqsg.mockdb') && fn();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

export const api = {
  register: (b: { name: string; nim: string; email: string; password: string }) => http<{ user: User }>('POST', '/auth/register', b),
  login: (b: { userId: string; password: string; role: Role }) => http<AuthPayload>('POST', '/auth/login', b),
  logout: () => http<{ ok: true }>('POST', '/auth/logout'),
  user: (id: string) => http<User>('GET', `/users/${id}`),

  activeSession: () => http<Session>('GET', '/sessions/active'),
  sessions: () => http<Session[]>('GET', '/sessions'),
  createSession: (b: { course: string; className: string; lab: string; durationMin: number }) => http<Session>('POST', '/sessions', b),
  updateSession: (id: string, b: Partial<Session> & { durationMin?: number }) => http<Session>('PATCH', `/sessions/${id}`, b),
  deleteSession: (id: string) => http<{ ok: true }>('DELETE', `/sessions/${id}`),

  aspraks: () => http<User[]>('GET', '/aspraks'),
  students: (asprakId?: string) => http<User[]>('GET', `/students${asprakId ? `?asprakId=${encodeURIComponent(asprakId)}` : ''}`),
  addStudent: (b: { name: string; nim: string; asprakId: string | null }) => http<User>('POST', '/students', b),
  updateStudent: (id: string, b: Partial<Pick<User, 'name' | 'nim' | 'asprakId' | 'seat'>>) => http<User>('PATCH', `/students/${id}`, b),
  deleteStudent: (id: string) => http<{ ok: true }>('DELETE', `/students/${id}`),

  seats: () => http<Seat[]>('GET', '/seats'),
  generateSeats: (asprakId: string) => http<{ assigned: number; seats: Seat[] }>('POST', '/seats/generate', { asprakId }),

  queue: (asprakId?: string) => http<Ticket[]>('GET', `/queue${asprakId ? `?asprakId=${encodeURIComponent(asprakId)}` : ''}`),
  myTicket: (studentId: string) => http<Ticket | null>('GET', `/queue/student/${studentId}`),
  raiseHand: (studentId: string) => http<Ticket>('POST', '/queue', { studentId }),
  cancelTicket: (id: string) => http<{ ok: true }>('DELETE', `/queue/${id}`),
  resolveTicket: (id: string) => http<{ ok: true }>('POST', `/queue/${id}/resolve`),
  reassignTicket: (id: string, asprakId: string) => http<Ticket>('PATCH', `/queue/${id}`, { asprakId }),

  stats: () => http<Stats>('GET', '/stats'),
};

/* ───────────── auth (token + user kept in localStorage) ───────────── */

const AUTH_KEY = 'aqsg.auth';
/** Demo identities used when a dashboard is opened without signing in. */
const DEMO_IDS: Record<Role, string> = { praktikan: 's-103012440008', asprak: 'u-rzp', aslab: 'u-aslab' };

export const auth = {
  get(): AuthPayload | null {
    try {
      return JSON.parse(localStorage.getItem(AUTH_KEY) ?? 'null');
    } catch {
      return null;
    }
  },
  token() {
    return auth.get()?.token ?? null;
  },
  set(p: AuthPayload) {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(p));
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      localStorage.removeItem(AUTH_KEY);
    } catch {
      /* ignore */
    }
  },
  /** The signed-in user for this role, else the seeded demo account (mock mode only). */
  async userFor(role: Role): Promise<User | null> {
    const a = auth.get();
    if (a && a.user.role === role) return api.user(a.user.id).catch(() => a.user);
    if (USE_MOCK) return api.user(DEMO_IDS[role]);
    return null;
  },
};

export const dashboardPath = (role: Role) => `/dashboard/${role === 'aslab' ? 'aslab' : role}`;
export const isMock = USE_MOCK;
