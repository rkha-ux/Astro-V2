import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Hand, X } from 'lucide-react';
import { api, auth } from '../../lib/api';
import { useLive } from '../../lib/hooks';
import type { Session, Ticket, User } from '../../lib/types';
import { LAB_COLUMNS, SEATS_PER_COLUMN, DISABLED_SEATS, seatPos } from '../../lib/types';
import { AppShell, Skeleton } from '../ui/AppShell';
import { Button, Card, Dot, Notice, PcBadge, Pill, cx } from '../ui/primitives';
import { Countdown, Elapsed } from '../ui/Timer';

export default function PraktikanView() {
  const [me, setMe] = useState<User | null>(null);
  const [asprak, setAsprak] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [helped, setHelped] = useState(false);
  const hadTicket = useRef(false);
  const cancelled = useRef(false);

  useEffect(() => {
    auth.userFor('praktikan').then((u) => {
      if (!u) return (window.location.href = '/login');
      setMe(u);
      if (u.asprakId) api.user(u.asprakId).then(setAsprak).catch(() => {});
    });
  }, []);

  const session = useLive<Session>(() => api.activeSession(), []);
  const ticket = useLive<Ticket | null>(() => (me ? api.myTicket(me.id) : Promise.resolve(null)), [me?.id], 2000);
  const queue = useLive<Ticket[]>(() => (me?.asprakId ? api.queue(me.asprakId) : Promise.resolve([])), [me?.asprakId], 2000);

  // A ticket that disappears without the student cancelling it means the asprak resolved it.
  useEffect(() => {
    if (ticket.data) {
      hadTicket.current = true;
      setHelped(false);
    } else if (ticket.data === null && hadTicket.current) {
      hadTicket.current = false;
      if (!cancelled.current) setHelped(true);
      cancelled.current = false;
    }
  }, [ticket.data]);

  async function raise() {
    if (!me) return;
    setBusy(true);
    setError(null);
    setHelped(false);
    try {
      const t = await api.raiseHand(me.id);
      ticket.setData(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memanggil Asprak');
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    if (!ticket.data) return;
    setBusy(true);
    cancelled.current = true;
    try {
      await api.cancelTicket(ticket.data.id);
      ticket.setData(null);
    } catch (e) {
      cancelled.current = false;
      setError(e instanceof Error ? e.message : 'Gagal membatalkan');
    } finally {
      setBusy(false);
    }
  }

  const s = session.data;
  const t = ticket.data;
  const waitingCount = queue.data?.length ?? 0;

  return (
    <AppShell user={me}>
      {/* ── session bar ── */}
      {/* ── session line: the page's title, with the clock beside it ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {s ? (
            <h1 className="text-[30px] font-bold sm:text-[34px]">{s.course}</h1>
          ) : (
            <Skeleton className="h-10 w-72" />
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <Dot tone="ok" /> Sesi aktif · {s?.lab ?? 'Lab'}
            </span>
            <span aria-hidden className="text-line-2">/</span>
            <span className="num text-[14px]">{s?.className}</span>
            <span aria-hidden className="text-line-2">/</span>
            <span>
              Asprak <span className="font-semibold text-ink">{asprak?.name ?? '—'}</span>
            </span>
          </p>
        </div>
        <Countdown endsAt={s?.endsAt} className="sm:min-w-[220px]" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* ── the one action ── */}
        <Card className="relative flex min-h-[440px] flex-col items-center justify-center overflow-hidden p-5 sm:p-8">
          {t ? (
            <ActiveTicket ticket={t} queue={queue.data ?? []} asprakName={asprak?.name} onCancel={cancel} busy={busy} />
          ) : (
            <div className="rise flex w-full max-w-[520px] flex-col items-center text-center">
              {helped && (
                <div className="mb-5 w-full">
                  <Notice tone="ok">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 shrink-0" /> Panggilan kamu sudah diselesaikan Asprak.
                    </span>
                  </Notice>
                </div>
              )}
              <button
                type="button"
                onClick={raise}
                disabled={busy || !me}
                className={cx(
                  'group relative flex aspect-[2.2] w-full flex-col items-center justify-center gap-3 rounded-lg border border-hand-edge bg-hand text-ink',
                  'shadow-[0_6px_0_0_var(--color-hand-edge)] transition-[transform,box-shadow,background-color] duration-100 ease-out',
                  'hover:-translate-y-0.5 hover:bg-[#f7bb26] hover:shadow-[0_8px_0_0_var(--color-hand-edge)] active:translate-y-[5px] active:shadow-[0_1px_0_0_var(--color-hand-edge)]',
                  'disabled:cursor-wait disabled:opacity-70',
                )}
                aria-describedby="raise-help"
              >
                <Hand className="size-10 stroke-[2] transition-transform group-hover:-rotate-12 sm:size-12" aria-hidden />
                <span className="text-[30px] font-extrabold leading-none tracking-[0.01em] sm:text-[40px]">RAISE HAND</span>
              </button>
              <p id="raise-help" className="mt-6 text-[16px] text-ink-2">
                Satu klik untuk memanggil Asprak ke <span className="num font-semibold text-ink">{me?.seat ?? 'kursimu'}</span>
              </p>
              <p className="mt-1 text-[14px] text-ink-3">
                {waitingCount === 0 ? 'Belum ada yang menunggu. Kamu akan langsung dilayani.' : `${waitingCount} praktikan sedang menunggu ${asprak?.name.split(' ')[0] ?? 'Asprak'}.`}
              </p>
              {error && (
                <div className="mt-4 w-full">
                  <Notice>{error}</Notice>
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="grid content-start gap-4">
          {/* ── where you sit ── */}
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[16.5px] font-bold">Lokasi duduk</h2>
              {me?.seat && <span className="text-[13.5px] text-ink-2">{seatPos(me.seat).jalur}, urutan ke-{seatPos(me.seat).row + 1}</span>}
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              {me ? <PcBadge code={me.seat} tone="brand" size="lg" /> : <Skeleton className="h-11 w-24" />}
              {asprak && <AsprakCode code={asprak.nim} size="lg" />}
            </div>
            <div className="mt-4">
              {me?.seat ? <SeatLocator seat={me.seat} /> : me && <p className="text-[14px] text-ink-3">Kursi belum dibagikan. Tunggu Asprak menjalankan penempatan kursi.</p>}
            </div>
          </Card>
          <QueuePanel queue={queue.data} meId={me?.id} asprakName={asprak?.name} />
        </div>
      </div>
    </AppShell>
  );
}

/* Active state: big queue number, wait timer, order preview, cancel. */
function ActiveTicket({ ticket, queue, asprakName, onCancel, busy }: { ticket: Ticket; queue: Ticket[]; asprakName?: string; onCancel: () => void; busy: boolean }) {
  const ahead = queue.filter((q) => q.position < ticket.position);
  return (
    <div className="rise flex w-full max-w-[520px] flex-col items-center text-center" aria-live="polite">
      <Pill tone="hand">
        <Dot pulse /> Tangan terangkat
      </Pill>
      <p className="mt-6 text-[15px] font-semibold text-ink-2">Posisi antrian</p>
      <p className="num mt-1 text-[88px] font-semibold leading-none tracking-[-0.06em] sm:text-[104px]">#{ticket.position}</p>
      <p className="mt-4 text-[16px] text-ink-2">
        {ticket.position === 1 ? 'Kamu berikutnya. ' : ''}
        <span className="font-semibold text-ink">{asprakName ?? 'Asprak'}</span> akan menuju ke <PcBadge code={ticket.seat} tone="brand" />
      </p>

      <div className="mt-6 flex items-center gap-2 rounded-sm bg-paper px-3 py-2 text-[14px] text-ink-2">
        Menunggu <Elapsed from={ticket.createdAt} className="text-[15px] font-semibold text-ink" />
      </div>

      <ol className="mt-6 flex flex-wrap items-center justify-center gap-1.5 text-[13px]" aria-label="Urutan antrian">
        <span className="mr-1 text-[13.5px] font-semibold text-ink-2">Antrian:</span>
        {queue.map((q, i) => (
          <li key={q.id} className="flex items-center gap-1.5">
            <span className={cx('num flex h-8 items-center gap-1.5 rounded-xs px-2', q.id === ticket.id ? 'bg-brand text-white' : 'bg-paper-2 text-ink-2')}>
              <span className="font-semibold">#{q.position}</span>
              <span>{q.seat ?? '—'}</span>
              <span className="text-[11px] font-semibold opacity-80">{q.asprakCode}</span>
              {q.id === ticket.id && <span className="font-sans text-[12.5px] font-semibold">(kamu)</span>}
            </span>
            {i < queue.length - 1 && <ChevronRight className="size-3.5 text-ink-3" aria-hidden />}
          </li>
        ))}
      </ol>
      {ahead.length > 0 && <p className="mt-2 text-[12.5px] text-ink-3">{ahead.length} praktikan di depanmu</p>}

      <Button variant="secondary" className="mt-8" onClick={onCancel} loading={busy} icon={<X className="size-4" aria-hidden />}>
        Batalkan Panggilan
      </Button>
    </div>
  );
}

/* Side panel: this asprak's queue, PC codes only (names are not shown to other students). */
function QueuePanel({ queue, meId, asprakName }: { queue: Ticket[] | null; meId?: string; asprakName?: string }) {
  return (
    <Card className="flex flex-col">
      <header className="border-b border-line px-4 py-3.5 sm:px-5">
        <h2 className="text-[16.5px] font-bold">Antrian {asprakName?.split(' ')[0] ?? 'Asprak'}</h2>
        <p className="mt-0.5 text-[13px] text-ink-3">Dilayani berurutan sesuai waktu panggil.</p>
      </header>
      <ol className="flex-1 divide-y divide-line">
        {queue === null && (
          <li className="p-4">
            <Skeleton className="h-10" />
          </li>
        )}
        {queue?.length === 0 && <li className="px-5 py-8 text-center text-[14px] text-ink-3">Antrian kosong.</li>}
        {queue?.map((q) => {
          const mine = q.studentId === meId;
          return (
            <li key={q.id} className={cx('flex items-center gap-3 px-4 py-3 sm:px-5', mine && 'bg-hand-soft/60')}>
              <span className="num w-8 text-[15px] font-semibold">#{q.position}</span>
              <PcBadge code={q.seat} tone={mine ? 'brand' : 'neutral'} />
              <AsprakCode code={q.asprakCode} />
              <span className="flex-1 text-[13.5px] text-ink-2">{mine ? <b className="text-ink">Kamu</b> : q.seat ? seatPos(q.seat).jalur : '—'}</span>
              <Elapsed from={q.createdAt} className="text-[12.5px] text-ink-3" />
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/* Where the seat is: the lab's 5 columns of 10 in miniature, with this student's seat filled in. */
function SeatLocator({ seat }: { seat: string }) {
  const { index, col, row, jalur } = seatPos(seat);
  return (
    <div className="min-w-0" role="img" aria-label={`Denah kursi: ${seat} ada di ${jalur}, urutan ke-${row + 1} dari ${SEATS_PER_COLUMN}`}>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${LAB_COLUMNS}, minmax(0,1fr))` }}>
        {Array.from({ length: LAB_COLUMNS }, (_, c) => (
          <div key={c} className="grid gap-[3px]">
            <span className={cx('pb-0.5 text-center text-[11px] font-semibold', c === col ? 'text-brand' : 'text-ink-3')}>K{c + 1}</span>
            {Array.from({ length: SEATS_PER_COLUMN }, (_, r) => {
              const n = c * SEATS_PER_COLUMN + r + 1;
              const isMe = n === index;
              const off = DISABLED_SEATS.includes(n);
              return (
                <span
                  key={r}
                  className={cx(
                    'num flex h-[18px] items-center justify-center rounded-[3px] text-[10px] leading-none',
                    isMe ? 'bg-brand font-semibold text-white' : off ? 'bg-[repeating-linear-gradient(135deg,var(--color-line-2)_0_2px,transparent_2px_4px)]' : c === col ? 'bg-brand-soft text-brand-deep' : 'bg-paper-2 text-transparent',
                  )}
                >
                  {isMe || c === col ? n : ''}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* The asprak's code (e.g. PAD), so a student knows whose group a seat belongs to. */
function AsprakCode({ code, size = 'sm' }: { code: string; size?: 'sm' | 'lg' }) {
  return (
    <span
      title={`Kode asprak: ${code}`}
      aria-label={`Kode asprak ${code}`}
      className={cx('inline-flex items-center rounded-xs bg-paper-2 font-semibold tracking-wide text-ink-2', size === 'lg' ? 'h-11 px-3 text-[15px]' : 'h-7 px-2 text-[12px]')}
    >
      {code}
    </span>
  );
}
