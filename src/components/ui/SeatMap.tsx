import { Fragment } from 'react';
import { DoorOpen, Monitor } from 'lucide-react';
import type { Seat, User } from '../../lib/types';
import { LAB_COLS, ROW_LETTERS } from '../../lib/types';
import { cx } from './primitives';

/**
 * Lab 3.2 floor plan: 4 rows (Jalur A–D) × 6 PCs, a centre aisle between PC 3 and 4,
 * and a cross aisle between rows B and C, with the door and the assistant desk on the front wall.
 *
 * mode "asprak": marigold = hand up in my group (with queue no.), indigo = my students,
 *                grey = another group, dashed = empty.
 * mode "aslab":  marigold = hand up, indigo = occupied (tile shows the group's asprak code), dashed = empty.
 */
export function SeatMap({
  seats,
  mode,
  asprakId,
  aspraks = [],
  highlight,
  onSeatClick,
}: {
  seats: Seat[];
  mode: 'asprak' | 'aslab';
  asprakId?: string;
  aspraks?: User[];
  highlight?: string | null;
  onSeatClick?: (seat: Seat) => void;
}) {
  const rows = [0, 1, 2, 3].map((r) => seats.filter((s) => s.row === r).sort((a, b) => a.col - b.col));
  const codeOf = (id: string | null) => aspraks.find((a) => a.id === id)?.nim ?? '';
  const half = LAB_COLS / 2;

  return (
    <div className="rounded-md border border-line-2 bg-brand-tint p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-3 text-[12.5px] font-semibold text-ink-2">
        <span className="flex items-center gap-1.5">
          <DoorOpen className="size-4" aria-hidden /> Pintu masuk
        </span>
        <span className="flex items-center gap-1.5 rounded-xs border border-line-2 bg-surface px-2.5 py-1">
          <Monitor className="size-4" aria-hidden /> Meja asisten
        </span>
      </div>

      <div className="grid items-center" style={{ gridTemplateColumns: `18px repeat(${half}, minmax(0,1fr)) 18px repeat(${half}, minmax(0,1fr))`, columnGap: 6 }}>
        <span />
        {Array.from({ length: LAB_COLS }, (_, c) => (
          <Fragment key={c}>
            {c === half && <span />}
            <span className="num pb-1 text-center text-[11px] text-ink-2">{c + 1}</span>
          </Fragment>
        ))}

        {rows.map((row, r) => (
          <Fragment key={r}>
            {r === 2 && <div className="aisle-h col-span-full my-1.5 h-3" aria-hidden />}
            <span className="num text-[11.5px] font-semibold text-ink-2" aria-hidden>
              {ROW_LETTERS[r]}
            </span>
            {row.map((seat) => (
              <Fragment key={seat.code}>
                {seat.col === half && <div className="aisle-v h-full min-h-10 self-stretch" aria-hidden />}
                <SeatTile
                  seat={seat}
                  mode={mode}
                  mine={!!seat.student && seat.student.asprakId === asprakId}
                  groupCode={mode === 'aslab' ? codeOf(seat.student?.asprakId ?? null) : ''}
                  active={highlight === seat.code}
                  onClick={onSeatClick}
                />
              </Fragment>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function SeatTile({ seat, mode, mine, groupCode, active, onClick }: { seat: Seat; mode: 'asprak' | 'aslab'; mine: boolean; groupCode: string; active: boolean; onClick?: (s: Seat) => void }) {
  // an asprak only sees their own group's hands; other groups' calls are not theirs to answer
  const raised = seat.raised !== null && (mode === 'aslab' || mine);
  const occupied = !!seat.student;
  const tone = raised
    ? 'bg-hand text-ink border-hand-edge'
    : occupied && (mode === 'aslab' || mine)
      ? 'bg-brand text-white border-brand'
      : occupied
        ? 'bg-stone-soft text-ink-2 border-line-2'
        : 'bg-surface/60 text-ink-3 border-dashed border-line-2';

  const state = raised ? `mengangkat tangan, antrian ${seat.raised}` : occupied ? (mine ? 'praktikan kamu' : 'terisi') : 'kosong';
  const label = `${seat.code}${seat.student ? `, ${seat.student.name}` : ''}, ${state}`;

  return (
    <button
      type="button"
      onClick={() => onClick?.(seat)}
      disabled={!onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cx(
        // phones: a fixed 44px tile that takes the column's width; wider screens: keep the seat's proportions
        'relative flex h-11 w-full min-w-0 flex-col items-center justify-center rounded-sm border leading-none sm:aspect-[1.15] sm:h-auto sm:min-h-11',
        'transition-transform duration-100 enabled:hover:-translate-y-px',
        tone,
        raised && 'ring-pulse',
        active && 'z-10 outline-[2.5px] outline-offset-2 outline-ink',
      )}
    >
      <span className="num text-[13px] font-semibold sm:text-[15px]">{seat.code.slice(3)}</span>
      {groupCode && <span className="num mt-1 text-[9px] font-medium sm:text-[10px]">{groupCode}</span>}
      {raised && (
        <span className="num absolute -right-1.5 -top-1.5 grid size-[18px] place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
          {seat.raised}
        </span>
      )}
    </button>
  );
}

export function SeatLegend({ items }: { items: { tone: 'hand' | 'brand' | 'stone' | 'empty'; label: string }[] }) {
  const sw = {
    hand: 'bg-hand border-hand-edge',
    brand: 'bg-brand border-brand',
    stone: 'bg-stone-soft border-line-2',
    empty: 'bg-surface border-dashed border-line-2',
  };
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden className={cx('size-3.5 rounded-[3px] border', sw[i.tone])} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
