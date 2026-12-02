export type Role = 'praktikan' | 'asprak' | 'aslab';

export interface User {
  id: string;
  role: Role;
  name: string;
  /** NIM for praktikan, asprak code (e.g. RZP) for asprak, staff id for aslab */
  nim: string;
  email?: string;
  /** praktikan only: which asprak supervises this student */
  asprakId?: string | null;
  /** praktikan only, e.g. "PC-08" */
  seat?: string | null;
}

export interface Session {
  id: string;
  course: string;
  className: string;
  lab: string;
  startedAt: number;
  endsAt: number;
  active: boolean;
}

export interface Ticket {
  id: string;
  studentId: string;
  studentName: string;
  nim: string;
  seat: string | null;
  asprakId: string;
  asprakName: string;
  createdAt: number;
  /** 1-based position inside this asprak's FIFO queue */
  position: number;
}

export interface SeatStudent {
  id: string;
  name: string;
  nim: string;
  asprakId: string | null;
}

export interface Seat {
  code: string; // PC-08
  index: number; // 1..24
  row: number; // 0..3
  col: number; // 0..5
  jalur: string; // B2
  student: SeatStudent | null;
  /** queue position within its asprak queue if this seat's student has a hand up */
  raised: number | null;
}

export interface Stats {
  present: number;
  activeTickets: number;
  aspraksOnDuty: number;
  seatsTotal: number;
}

export interface AuthPayload {
  token: string;
  user: User;
}

export const LAB_ROWS = 4;
export const LAB_COLS = 6;
export const ROW_LETTERS = 'ABCD';

export function seatCode(index: number) {
  return `PC-${String(index).padStart(2, '0')}`;
}
export function seatPos(code: string) {
  const index = Number(code.replace(/\D/g, ''));
  const row = Math.floor((index - 1) / LAB_COLS);
  const col = (index - 1) % LAB_COLS;
  return { index, row, col, jalur: `${ROW_LETTERS[row]}${col + 1}` };
}
