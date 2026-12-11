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
  /** asprak code, e.g. PAD */
  asprakCode: string;
  createdAt: number;
  /** 1-based position inside this asprak's FIFO queue */
  position: number;
}

export interface SeatStudent {
  id: string;
  name: string;
  nim: string;
  asprakId: string | null;
  /** code of this student's asprak, e.g. PAD */
  asprakCode: string | null;
}

export interface Seat {
  code: string; // PC-08
  index: number; // 1..50
  /** column, 0-based: seats 1-10 are column 0, 11-20 column 1, ... */
  col: number;
  /** place in its column, 0-based (seat 1 and 11 are 0) */
  row: number;
  /** where the seat is, in words: "Kolom 1" */
  jalur: string;
  /** a seat no student is ever placed in (seats 1 and 2 by default) */
  disabled: boolean;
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

/**
 * Lab seat layout, the same as the lab's seat generator: seats numbered 1-50 in
 * 5 columns of 10 (column 1 holds seats 1-10). Seats 1 and 2 stay empty.
 */
export const SEATS_PER_COLUMN = 10;
export const LAB_COLUMNS = 5;
export const LAB_SEATS = SEATS_PER_COLUMN * LAB_COLUMNS;
export const DISABLED_SEATS: readonly number[] = [1, 2];

export function seatCode(index: number) {
  return `PC-${String(index).padStart(2, '0')}`;
}
export function seatPos(code: string) {
  const index = Number(code.replace(/\D/g, ''));
  const col = Math.floor((index - 1) / SEATS_PER_COLUMN);
  const row = (index - 1) % SEATS_PER_COLUMN;
  return { index, col, row, jalur: `Kolom ${col + 1}`, disabled: DISABLED_SEATS.includes(index) };
}
