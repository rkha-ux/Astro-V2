import type { Seat, User } from '../../lib/types';
import { LAB_COLUMNS } from '../../lib/types';
import { cx } from './primitives';

/**
 * Lab seat map, the same layout as the lab's seat generator: seats 1–50 in 5 columns of 10
 * (column 1 holds seats 1–10). Seats 1 and 2 are not used.
 *
 * mode "asprak": marigold = hand up in my group (with queue no.), indigo = my students,
 *                grey = another group, white = empty.
 * mode "aslab":  marigold = hand up, indigo = occupied, white = empty.
 * Every occupied seat shows its asprak's code (e.g. PAD) in both modes.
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
  const columns = Array.from({ length: LAB_COLUMNS }, (_, c) => seats.filter((s) => s.col === c).sort((a, b) => a.index - b.index));
  const codeOf = (seat: Seat) => seat.student?.asprakCode ?? aspraks.find((a) => a.id === seat.student?.asprakId)?.nim ?? '';

  return (
    <div className="grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${LAB_COLUMNS}, minmax(0,1fr))` }}>
      {columns.map((column, c) => (
        <div key={c} className="@container min-w-0 overflow-hidden rounded-md border border-line bg-surface">
          <div className="border-b border-line bg-paper px-1.5 py-1.5 text-center text-[11px] font-semibold text-ink-2 sm:text-[12px]">
            <span className="@min-[96px]:hidden">K{c + 1}</span>
            <span className="hidden @min-[96px]:inline">Kolom {c + 1}</span>
          </div>
          <ol className="divide-y divide-line">
            {column.map((seat) => (
              <li key={seat.code}>
                <SeatRow
                  seat={seat}
                  mode={mode}
                  mine={!!seat.student && seat.student.asprakId === asprakId}
                  groupCode={codeOf(seat)}
                  active={highlight === seat.code}
                  onClick={onSeatClick}
                />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

function SeatRow({ seat, mode, mine, groupCode, active, onClick }: { seat: Seat; mode: 'asprak' | 'aslab'; mine: boolean; groupCode: string; active: boolean; onClick?: (s: Seat) => void }) {
  // an asprak only sees their own group's hands; other groups' calls are not theirs to answer
  const raised = seat.raised !== null && (mode === 'aslab' || mine);
  const occupied = !!seat.student;
  const tone = seat.disabled
    ? 'bg-[repeating-linear-gradient(135deg,var(--color-paper-2)_0_4px,transparent_4px_8px)] text-ink-3'
    : raised
      ? 'bg-hand text-ink'
      : occupied && (mode === 'aslab' || mine)
        ? 'bg-brand text-white'
        : occupied
          ? 'bg-stone-soft text-ink-2'
          : 'bg-surface text-ink-3';

  const state = seat.disabled
    ? 'tidak dipakai'
    : raised
      ? `mengangkat tangan, antrian ${seat.raised}`
      : occupied
        ? mine
          ? 'praktikan kamu'
          : 'terisi'
        : 'kosong';
  const label = `${seat.code}${seat.student ? `, ${seat.student.name}` : ''}${groupCode ? `, asprak ${groupCode}` : ''}, ${state}`;
  const firstName = seat.student?.name.split(' ')[0] ?? '';

  return (
    <button
      type="button"
      onClick={() => onClick?.(seat)}
      disabled={!onClick || seat.disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cx(
        'relative flex h-11 w-full min-w-0 items-center gap-1.5 px-1.5 text-left leading-none sm:h-9 sm:px-2',
        'transition-[filter] duration-100 enabled:hover:brightness-95',
        tone,
        raised && 'ring-pulse',
        active && 'z-10 outline-[2.5px] -outline-offset-[2.5px] outline-ink',
      )}
    >
      <span className="num w-[2ch] shrink-0 text-[12px] font-semibold sm:text-[13px]">{seat.index}</span>
      <span className="hidden min-w-0 flex-1 truncate text-[12px] @min-[96px]:inline">
        {seat.disabled ? '—' : firstName}
      </span>
      {groupCode && !seat.disabled && (
        <span className="ml-auto shrink-0 rounded-[3px] bg-black/10 px-1 py-0.5 text-[10px] font-semibold tracking-wide">{groupCode}</span>
      )}
      {raised && (
        <span className="num grid size-[18px] shrink-0 place-items-center rounded-full bg-ink text-[10px] font-semibold text-white">
          {seat.raised}
        </span>
      )}
    </button>
  );
}

export function SeatLegend({ items }: { items: { tone: 'hand' | 'brand' | 'stone' | 'empty' | 'off'; label: string }[] }) {
  const sw = {
    hand: 'bg-hand border-hand-edge',
    brand: 'bg-brand border-brand',
    stone: 'bg-stone-soft border-line-2',
    empty: 'bg-surface border-line-2',
    off: 'bg-[repeating-linear-gradient(135deg,var(--color-line-2)_0_2px,transparent_2px_4px)] border-line-2',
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
