import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeftRight, Check, Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { api, auth } from '../../lib/api';
import { useLive } from '../../lib/hooks';
import type { Seat, Session, Stats, Ticket, User } from '../../lib/types';
import { AppShell, Skeleton } from '../ui/AppShell';
import { Button, Card, CardHead, Dot, Empty, Field, Notice, PcBadge, Pill, Select, cx } from '../ui/primitives';
import { SeatLegend, SeatMap } from '../ui/SeatMap';
import { Elapsed } from '../ui/Timer';

type Say = (tone: 'ok' | 'danger', text: string) => void;

export default function AslabView() {
  const [me, setMe] = useState<User | null>(null);
  const [tab, setTab] = useState<'queue' | 'master'>('queue');
  const [picked, setPicked] = useState<Seat | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    auth.userFor('aslab').then((u) => (u ? setMe(u) : (window.location.href = '/login')));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const stats = useLive<Stats>(() => api.stats(), [], 2000);
  const seats = useLive<Seat[]>(() => api.seats(), [], 2000);
  const queue = useLive<Ticket[]>(() => api.queue(), [], 2000);
  const aspraks = useLive<User[]>(() => api.aspraks(), [], 10000);
  const session = useLive<Session>(() => api.activeSession(), []);
  const say: Say = (tone, text) => setToast({ tone, text });

  const pickedLive = picked ? seats.data?.find((x) => x.code === picked.code) ?? picked : null;
  const asprakName = (id: string | null | undefined) => aspraks.data?.find((a) => a.id === id)?.name ?? '—';

  return (
    <AppShell user={me}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold sm:text-[34px]">Ruang praktikum sekarang</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <Dot tone="ok" /> Sesi aktif
            </span>
            {session.data && (
              <>
                <span aria-hidden className="text-line-2">/</span>
                <span>{session.data.course}</span>
                <span className="num text-[14px]">{session.data.className}</span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* ── KPI ── */}
      <Card as="div" className="mt-5 grid divide-y divide-line overflow-hidden sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Kpi label="Total praktikan hadir" value={stats.data?.present} sub={stats.data ? `dari ${stats.data.seatsTotal} kursi` : ''} />
        <Kpi label="Total antrian aktif ruangan" value={stats.data?.activeTickets} sub="tangan terangkat" hot={!!stats.data?.activeTickets} />
        <Kpi label="Asprak bertugas" value={stats.data?.aspraksOnDuty} sub="di sesi ini" />
      </Card>

      {toast && (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-sm rise sm:inset-x-auto sm:right-6">
          <Notice tone={toast.tone}>{toast.text}</Notice>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* ── global map ── */}
        <Card className="self-start">
          <CardHead title="Denah kursi" sub="5 kolom × 10 kursi · kode = Asprak kelompoknya" action={<SeatLegend items={[{ tone: 'brand', label: 'Terisi' }, { tone: 'hand', label: 'Raise Hand' }, { tone: 'empty', label: 'Kosong' }, { tone: 'off', label: 'Tidak dipakai' }]} />} />
          <div className="p-3 sm:p-5">
            {seats.data ? (
              <SeatMap seats={seats.data} mode="aslab" aspraks={aspraks.data ?? []} highlight={pickedLive?.code} onSeatClick={(s) => setPicked((p) => (p?.code === s.code ? null : s))} />
            ) : (
              <Skeleton className="aspect-[1.5]" />
            )}
            <div className="mt-3 flex min-h-12 items-center gap-3 rounded-sm bg-paper px-3 py-2.5 text-[13.5px]" aria-live="polite">
              {pickedLive ? (
                <>
                  <PcBadge code={pickedLive.code} tone={pickedLive.raised ? 'hand' : pickedLive.student ? 'brand' : 'muted'} />
                  {pickedLive.student ? (
                    <span className="min-w-0 text-ink-2">
                      <b className="text-ink">{pickedLive.student.name}</b> <span className="num text-[13px]">{pickedLive.student.nim}</span> · Asprak {asprakName(pickedLive.student.asprakId)}
                      {pickedLive.raised && <span className="ml-1 font-semibold text-hand-deep">· antrian #{pickedLive.raised}</span>}
                    </span>
                  ) : (
                    <span className="text-ink-3">Kursi kosong · {pickedLive.jalur}</span>
                  )}
                </>
              ) : (
                <span className="text-ink-3">Pilih kursi untuk melihat siapa yang duduk di sana.</span>
              )}
            </div>
          </div>
        </Card>

        {/* ── management tabs ── */}
        <Card className="self-start">
          <Tabs tab={tab} setTab={setTab} count={queue.data?.length ?? 0} />
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === 'queue' ? <GlobalQueue queue={queue.data} aspraks={aspraks.data ?? []} say={say} /> : <Master aspraks={aspraks.data ?? []} say={say} />}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function Kpi({ label, value, sub, hot }: { label: string; value: number | undefined; sub: string; hot?: boolean }) {
  return (
    <div className={cx('flex items-center justify-between gap-4 px-4 py-4 sm:px-5', hot && 'bg-hand-soft')}>
      <div>
        <p className={cx('text-[14px] font-semibold', hot ? 'text-hand-deep' : 'text-ink-2')}>{label}</p>
        <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>
      </div>
      <div className="flex items-center gap-2">
        {hot && <Dot pulse />}
        {value === undefined ? <Skeleton className="h-8 w-12" /> : <p className="num text-[26px] font-medium leading-none tracking-[-0.03em]">{value}</p>}
      </div>
    </div>
  );
}

function Tabs({ tab, setTab, count }: { tab: 'queue' | 'master'; setTab: (t: 'queue' | 'master') => void; count: number }) {
  const ids = ['queue', 'master'] as const;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
    setTab(ids[n]);
    refs.current[n]?.focus();
  };
  return (
    <div role="tablist" aria-label="Panel manajemen" className="flex border-b border-line px-2">
      {ids.map((id, i) => {
        const on = tab === id;
        return (
          <button
            key={id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`tab-${id}`}
            role="tab"
            aria-selected={on}
            aria-controls={`panel-${id}`}
            tabIndex={on ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cx('relative flex h-13 items-center gap-2 px-3 text-[14px] font-semibold transition-colors', on ? 'text-brand' : 'text-ink-2 hover:text-ink')}
          >
            {id === 'queue' ? 'Antrian Global' : 'Master Sesi & Kelompok'}
            {id === 'queue' && count > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-hand px-1 text-[11.5px] font-semibold text-ink">{count}</span>}
            <span aria-hidden className={cx('absolute inset-x-2 -bottom-px h-[3px] rounded-t-sm transition-colors', on ? 'bg-brand' : 'bg-transparent')} />
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────── Tab 1: global queue ─────────────── */

function GlobalQueue({ queue, aspraks, say }: { queue: Ticket[] | null; aspraks: User[]; say: Say }) {
  if (queue === null) return <div className="p-4"><Skeleton className="h-24" /></div>;
  if (!queue.length) return <Empty title="Ruangan tenang">Belum ada praktikan yang mengangkat tangan.</Empty>;
  const sorted = [...queue].sort((a, b) => a.createdAt - b.createdAt);
  return (
    <ol className="divide-y divide-line" aria-live="polite">
      {sorted.map((t) => <GlobalTicket key={t.id} t={t} aspraks={aspraks} say={say} />)}
    </ol>
  );
}

function GlobalTicket({ t, aspraks, say }: { t: Ticket; aspraks: User[]; say: Say }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(t.asprakId);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (to === t.asprakId) return setOpen(false);
    setBusy(true);
    try {
      const r = await api.reassignTicket(t.id, to);
      say('ok', `${t.studentName} dialihkan ke ${r.asprakName}.`);
      setOpen(false);
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal mengalihkan');
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <PcBadge code={t.seat} tone="hand" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{t.studentName}</p>
          <p className="text-[12.5px] text-ink-3">
            <Elapsed from={t.createdAt} className="font-semibold text-ink-2" /> · Asprak {t.asprakName.split(' ')[0]} · #{t.position}
          </p>
        </div>
        {!open && (
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)} icon={<ArrowLeftRight className="size-3.5" aria-hidden />}>
            Reassign Asprak
          </Button>
        )}
      </div>
      {open && (
        <div className="rise mt-2.5 flex flex-wrap items-center gap-2 rounded-sm bg-paper p-2">
          <label htmlFor={`re-${t.id}`} className="text-[12.5px] font-semibold text-ink-2">Alihkan ke</label>
          <Select id={`re-${t.id}`} value={to} onChange={(e) => setTo(e.target.value)} className="flex-1">
            {aspraks.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}{a.id === t.asprakId ? ' (sekarang)' : ''}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="primary" onClick={save} loading={busy} icon={<Check className="size-3.5" aria-hidden />}>Simpan</Button>
          <Button size="sm" variant="ghost" onClick={() => { setOpen(false); setTo(t.asprakId); }}>Batal</Button>
        </div>
      )}
    </li>
  );
}

/* ─────────────── Tab 2: sessions & groups ─────────────── */

function Master({ aspraks, say }: { aspraks: User[]; say: Say }) {
  const sessions = useLive<Session[]>(() => api.sessions(), [], 6000);
  const students = useLive<User[]>(() => api.students(), [], 6000);
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <section className="border-b border-line px-4 py-4 sm:px-5" aria-labelledby="h-sesi">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 id="h-sesi" className="text-[15px] font-bold">Sesi praktikum</h3>
          <Button size="sm" variant="primary" onClick={() => setAdding((a) => !a)} aria-expanded={adding} icon={<Plus className="size-3.5" aria-hidden />}>
            Sesi
          </Button>
        </div>
        {adding && <SessionForm onDone={(m) => { setAdding(false); if (m) say('ok', m); }} />}
        <ul className="space-y-2">
          {sessions.data === null && <Skeleton className="h-14" />}
          {sessions.data?.map((s) => <SessionRow key={s.id} s={s} say={say} />)}
          {sessions.data?.length === 0 && <p className="text-[13.5px] text-ink-3">Belum ada sesi.</p>}
        </ul>
      </section>

      <section className="px-4 py-4 sm:px-5" aria-labelledby="h-kel">
        <h3 id="h-kel" className="text-[15px] font-bold">Kelompok: Praktikan → Asprak</h3>
        <p className="mb-3 mt-0.5 text-[12.5px] text-ink-3">Perubahan langsung berlaku, termasuk antrian yang sedang berjalan.</p>
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto rounded-sm border border-line">
          {students.data === null && <li className="p-3"><Skeleton className="h-8" /></li>}
          {students.data?.map((s) => <GroupRow key={s.id} s={s} aspraks={aspraks} say={say} />)}
        </ul>
      </section>
    </div>
  );
}

function GroupRow({ s, aspraks, say }: { s: User; aspraks: User[]; say: Say }) {
  const [busy, setBusy] = useState(false);
  async function change(asprakId: string) {
    setBusy(true);
    try {
      await api.updateStudent(s.id, { asprakId: asprakId || null });
      say('ok', `${s.name} → ${aspraks.find((a) => a.id === asprakId)?.name ?? 'tanpa Asprak'}`);
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal menyimpan');
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold">{s.name}</p>
        <p className="num text-[12px] text-ink-3">{s.nim} · {s.seat ?? 'tanpa kursi'}</p>
      </div>
      <label htmlFor={`g-${s.id}`} className="sr-only">Asprak untuk {s.name}</label>
      <Select id={`g-${s.id}`} value={s.asprakId ?? ''} onChange={(e) => change(e.target.value)} disabled={busy} className="w-[150px] sm:w-[170px]">
        <option value="">— Belum ada —</option>
        {aspraks.map((a) => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </Select>
    </li>
  );
}

function SessionRow({ s, say }: { s: Session; say: Say }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [busy, setBusy] = useState(false);
  async function act(fn: () => Promise<unknown>, msg: string) {
    setBusy(true);
    try {
      await fn();
      say('ok', msg);
      setMode('view');
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal');
    } finally {
      setBusy(false);
    }
  }
  if (mode === 'edit') return <li><SessionForm initial={s} onDone={(m) => { setMode('view'); if (m) say('ok', m); }} /></li>;
  return (
    <li className={cx('rounded-sm border px-3 py-2.5', s.active ? 'border-brand/40 bg-brand-soft/40' : 'border-line')}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">
            {s.course} <span className="text-ink-3">–</span> <span className="num text-[13px]">{s.className}</span>
          </p>
          <p className="text-[12.5px] text-ink-3">
            {s.lab} · {fmtTime(s.startedAt)}–{fmtTime(s.endsAt)}
          </p>
        </div>
        {s.active ? (
          <Pill tone="brand"><Dot tone="brand" /> Aktif</Pill>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => act(() => api.updateSession(s.id, { active: true }), `${s.course} sekarang sesi aktif.`)} icon={<Play className="size-3.5" aria-hidden />}>Aktifkan</Button>
        )}
      </div>
      <div className="mt-1.5 flex justify-end gap-0.5">
        {mode === 'delete' ? (
          <>
            <span className="mr-1 self-center text-[12.5px] text-ink-2">Hapus sesi ini?</span>
            <Button size="sm" variant="danger" loading={busy} onClick={() => act(() => api.deleteSession(s.id), 'Sesi dihapus.')}>Ya, hapus</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode('view')}>Batal</Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => setMode('edit')} icon={<Pencil className="size-3.5" aria-hidden />}>Edit</Button>
            <Button size="sm" variant="danger" onClick={() => setMode('delete')} icon={<Trash2 className="size-3.5" aria-hidden />}>Hapus</Button>
          </>
        )}
      </div>
    </li>
  );
}

function SessionForm({ initial, onDone }: { initial?: Session; onDone: (msg?: string) => void }) {
  const [course, setCourse] = useState(initial?.course ?? '');
  const [className, setClassName] = useState(initial?.className ?? '');
  const [lab, setLab] = useState(initial?.lab ?? 'Lab Informatika');
  const [dur, setDur] = useState(initial ? String(Math.round((initial.endsAt - initial.startedAt) / 60000)) : '120');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const body = { course, className, lab, durationMin: Number(dur) || 120 };
      if (initial) await api.updateSession(initial.id, body);
      else await api.createSession(body);
      onDone(initial ? 'Sesi diperbarui.' : 'Sesi baru dibuat.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan');
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="rise mb-3 grid gap-2.5 rounded-sm border border-line bg-paper p-3 sm:grid-cols-2">
      <Field label="Mata kuliah" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Sistem Operasi" autoFocus />
      <Field label="Kelas" mono value={className} onChange={(e) => setClassName(e.target.value)} placeholder="IF-48-INT" />
      <Field label="Ruang" value={lab} onChange={(e) => setLab(e.target.value)} />
      <Field label="Durasi (menit)" mono inputMode="numeric" value={dur} onChange={(e) => setDur(e.target.value)} />
      {err && <p className="text-[13px] font-medium text-danger sm:col-span-2">{err}</p>}
      <div className="flex gap-1.5 sm:col-span-2">
        <Button type="submit" variant="primary" size="sm" loading={busy}>{initial ? 'Simpan perubahan' : 'Buat sesi'}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => onDone()} icon={<X className="size-3.5" aria-hidden />}>Batal</Button>
      </div>
    </form>
  );
}

function fmtTime(ms: number) {
  return new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}
