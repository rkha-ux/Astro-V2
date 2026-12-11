import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, Wand2, X } from 'lucide-react';
import { api, auth } from '../../lib/api';
import { useLive, useNow } from '../../lib/hooks';
import type { Seat, Session, Ticket, User } from '../../lib/types';
import { AppShell, Skeleton } from '../ui/AppShell';
import { Button, Card, CardHead, Dot, Empty, Field, Notice, PcBadge, Select, cx } from '../ui/primitives';
import { SeatLegend, SeatMap } from '../ui/SeatMap';
import { Countdown, Elapsed } from '../ui/Timer';

export default function AsprakView() {
  const [me, setMe] = useState<User | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);

  useEffect(() => {
    auth.userFor('asprak').then((u) => (u ? setMe(u) : (window.location.href = '/login')));
  }, []);

  const session = useLive<Session>(() => api.activeSession(), []);
  const students = useLive<User[]>(() => (me ? api.students(me.id) : Promise.resolve([])), [me?.id]);
  const seats = useLive<Seat[]>(() => api.seats(), [], 2000);
  const queue = useLive<Ticket[]>(() => (me ? api.queue(me.id) : Promise.resolve([])), [me?.id], 2000);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const raisedIds = useMemo(() => new Set((queue.data ?? []).map((t) => t.studentId)), [queue.data]);
  const say = (tone: 'ok' | 'danger', text: string) => setToast({ tone, text });

  const pick = (code: string | null | undefined) => {
    if (!code) return;
    setHighlight((h) => (h === code ? null : code));
    if (window.matchMedia('(max-width: 1023px)').matches) document.getElementById('denah')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const s = session.data;
  const active = queue.data?.length ?? 0;

  return (
    <AppShell user={me}>
      {/* ── session header ── */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {s ? (
            <h1 className="text-[30px] font-bold sm:text-[34px]">
              {s.course} <span className="font-medium text-ink-3">·</span> {s.lab}
            </h1>
          ) : (
            <Skeleton className="h-10 w-72" />
          )}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <Dot tone="ok" /> Sesi aktif
            </span>
            <span aria-hidden className="text-line-2">/</span>
            <span className="num text-[14px]">{s?.className}</span>
            <span aria-hidden className="text-line-2">/</span>
            <span>
              Asprak <span className="font-semibold text-ink">{me?.name ?? '—'}</span>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-stretch gap-2.5">
          <div
            className={cx('flex min-w-[150px] flex-col justify-center rounded-md border px-4 py-3', active ? 'border-hand-edge bg-hand-soft' : 'border-line bg-surface')}
            role="status"
            aria-live="polite"
          >
            <p className={cx('text-[13px] font-medium', active ? 'text-hand-deep' : 'text-ink-3')}>Antrian aktif</p>
            <p className="mt-1 flex items-center gap-2">
              <span className="num text-[24px] font-medium leading-none">{active}</span>
              {active > 0 && <Dot pulse />}
            </p>
          </div>
          <Countdown endsAt={s?.endsAt} label="Sisa waktu" className="min-w-[180px] flex-1" />
        </div>
      </div>

      {toast && (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-sm rise sm:inset-x-auto sm:right-6">
          <Notice tone={toast.tone}>{toast.text}</Notice>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        <Roster me={me} students={students.data} raisedIds={raisedIds} highlight={highlight} onPick={pick} say={say} />

        <div className="grid content-start gap-4">
          <Card id="denah">
            <CardHead title="Denah kursi" sub="5 kolom × 10 kursi · pilih kursi atau badge PC untuk menyorot" />
            <div className="p-3 sm:p-4">
              {seats.data ? (
                <SeatMap seats={seats.data} mode="asprak" asprakId={me?.id} highlight={highlight} onSeatClick={(st) => setHighlight((h) => (h === st.code ? null : st.code))} />
              ) : (
                <Skeleton className="aspect-[1.5]" />
              )}
              <div className="mt-3">
                <SeatLegend
                  items={[
                    { tone: 'hand', label: 'Angkat tangan (no. antrian)' },
                    { tone: 'brand', label: 'Praktikan saya' },
                    { tone: 'stone', label: 'Kelompok lain' },
                    { tone: 'empty', label: 'Kosong' },
                    { tone: 'off', label: 'Tidak dipakai' },
                  ]}
                />
              </div>
            </div>
          </Card>

          <LiveQueue queue={queue.data} onPick={pick} highlight={highlight} say={say} />
        </div>
      </div>
    </AppShell>
  );
}

/* ─────────────── roster CRUD ─────────────── */

function Roster({ me, students, raisedIds, highlight, onPick, say }: { me: User | null; students: User[] | null; raisedIds: Set<string>; highlight: string | null; onPick: (c: string | null | undefined) => void; say: (t: 'ok' | 'danger', m: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [generating, setGenerating] = useState(false);

  async function generate() {
    if (!me) return;
    setGenerating(true);
    try {
      const r = await api.generateSeats(me.id);
      say('ok', `${r.assigned} kursi dibagikan dalam satu blok dekat meja asisten.`);
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal membagikan kursi');
    } finally {
      setGenerating(false);
    }
  }

  const count = students?.length ?? 0;
  const raised = students?.filter((s) => raisedIds.has(s.id)).length ?? 0;

  return (
    <Card className="flex flex-col self-start">
      <CardHead
        title="Daftar praktikan saya"
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={generate} loading={generating} icon={<Wand2 className="size-3.5" aria-hidden />}>
              Generate Kursi Otomatis
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAdding((a) => !a)} aria-expanded={adding} icon={<Plus className="size-3.5" aria-hidden />}>
              Tambah Praktikan
            </Button>
          </div>
        }
      />

      {adding && me && <AddStudent asprakId={me.id} onDone={(m) => { setAdding(false); if (m) say('ok', m); }} />}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[14px]">
          <thead>
            <tr className="border-b border-line bg-paper text-[13px] text-ink-2">
              <th scope="col" className="hidden py-2.5 pl-4 pr-2 font-semibold sm:table-cell sm:pl-5">NIM</th>
              <th scope="col" className="py-2.5 pl-4 pr-2 font-semibold sm:px-2">Nama</th>
              <th scope="col" className="px-2 py-2.5 font-semibold">Kursi</th>
              <th scope="col" className="py-2.5 pl-2 pr-4 text-right font-semibold sm:pr-5">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {students === null &&
              [0, 1, 2].map((i) => (
                <tr key={i}>
                  <td colSpan={4} className="px-5 py-3">
                    <Skeleton className="h-6" />
                  </td>
                </tr>
              ))}
            {students?.map((s) => <Row key={s.id} s={s} raised={raisedIds.has(s.id)} active={!!s.seat && highlight === s.seat} onPick={onPick} say={say} />)}
          </tbody>
        </table>
        {students?.length === 0 && <Empty title="Belum ada praktikan">Tambahkan praktikan ke kelompok kamu, lalu bagikan kursi otomatis.</Empty>}
      </div>

      <footer className="mt-auto flex items-center gap-2 border-t border-line px-4 py-3 text-[13.5px] text-ink-2 sm:px-5">
        <span className="num font-semibold text-ink">{count}</span> praktikan
        <span aria-hidden className="text-line-2">|</span>
        <span className="num font-semibold text-hand-deep">{raised}</span> sedang mengangkat tangan
      </footer>
    </Card>
  );
}

function Row({ s, raised, active, onPick, say }: { s: User; raised: boolean; active: boolean; onPick: (c: string | null | undefined) => void; say: (t: 'ok' | 'danger', m: string) => void }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view');
  const [name, setName] = useState(s.name);
  const [nim, setNim] = useState(s.nim);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.updateStudent(s.id, { name, nim });
      setMode('view');
      say('ok', `Data ${name} disimpan.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menyimpan');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await api.deleteStudent(s.id);
      say('ok', `${s.name} dihapus dari kelompok.`);
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal menghapus');
      setBusy(false);
    }
  }

  if (mode === 'edit')
    return (
      <tr className="bg-paper">
        <td colSpan={4} className="px-4 py-3 sm:px-5">
          <form onSubmit={save} className="grid gap-2 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-end">
            <Field label="NIM" mono value={nim} onChange={(e) => setNim(e.target.value)} inputMode="numeric" />
            <Field label="Nama" value={name} onChange={(e) => setName(e.target.value)} />
            <div className="flex gap-1.5">
              <Button type="submit" size="md" variant="primary" loading={busy} icon={<Check className="size-4" aria-hidden />}>
                Simpan
              </Button>
              <Button type="button" size="md" variant="ghost" onClick={() => { setMode('view'); setName(s.name); setNim(s.nim); setErr(null); }}>
                Batal
              </Button>
            </div>
            {err && <p className="text-[13px] font-medium text-danger sm:col-span-3">{err}</p>}
          </form>
        </td>
      </tr>
    );

  return (
    <tr className={cx('transition-colors', active && 'bg-brand-tint', raised && !active && 'bg-hand-soft/50')}>
      <td className="num hidden py-2.5 pl-4 pr-2 text-[12.5px] text-ink-2 sm:table-cell sm:pl-5">{s.nim}</td>
      <td className="py-2.5 pl-4 pr-2 font-medium sm:px-2">
        <span className="flex items-center gap-2">
          <span className="min-w-0">
            {s.name}
            <span className="num block text-[12px] font-normal text-ink-3 sm:hidden">{s.nim}</span>
          </span>
          {raised && (
            <span title="Sedang mengangkat tangan" className="flex items-center">
              <Dot pulse />
              <span className="sr-only">sedang mengangkat tangan</span>
            </span>
          )}
        </span>
      </td>
      <td className="px-2 py-1.5">
        {s.seat ? <PcBadge code={s.seat} tone={raised ? 'hand' : 'neutral'} onClick={() => onPick(s.seat)} active={active} label={`Sorot ${s.seat} milik ${s.name} di denah`} /> : <span className="text-[12.5px] text-ink-3">Belum ada</span>}
      </td>
      <td className="py-1.5 pl-2 pr-3 text-right sm:pr-4">
        {mode === 'delete' ? (
          <span className="inline-flex items-center gap-1">
            <span className="mr-1 text-[13.5px] text-ink-2">Hapus?</span>
            <Button size="sm" variant="danger" onClick={remove} loading={busy}>Ya, hapus</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode('view')}>Batal</Button>
          </span>
        ) : (
          <span className="inline-flex gap-0.5">
            <Button size="sm" variant="ghost" onClick={() => setMode('edit')} icon={<Pencil className="size-3.5" aria-hidden />} aria-label={`Edit ${s.name}`} className="max-sm:w-11 max-sm:px-0">
              <span className="max-sm:sr-only">Edit</span>
            </Button>
            <Button size="sm" variant="danger" onClick={() => setMode('delete')} icon={<Trash2 className="size-3.5" aria-hidden />} aria-label={`Hapus ${s.name}`} className="max-sm:w-11 max-sm:px-0">
              <span className="max-sm:sr-only">Hapus</span>
            </Button>
          </span>
        )}
      </td>
    </tr>
  );
}

function AddStudent({ asprakId, onDone }: { asprakId: string; onDone: (msg?: string) => void }) {
  const [name, setName] = useState('');
  const [nim, setNim] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.addStudent({ name, nim, asprakId });
      onDone(`${name} ditambahkan. Jalankan Generate Kursi untuk memberi kursi.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gagal menambah');
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="rise grid gap-2 border-b border-line bg-paper px-4 py-3.5 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end sm:px-5">
      <Field label="NIM" mono inputMode="numeric" placeholder="103012440030" value={nim} onChange={(e) => setNim(e.target.value)} autoFocus />
      <Field label="Nama lengkap" placeholder="Nama sesuai KRS" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="flex gap-1.5">
        <Button type="submit" variant="primary" loading={busy}>Simpan</Button>
        <Button type="button" variant="ghost" onClick={() => onDone()} aria-label="Tutup form" icon={<X className="size-4" aria-hidden />} />
      </div>
      {err && <p className="text-[13px] font-medium text-danger sm:col-span-3">{err}</p>}
    </form>
  );
}

/* ─────────────── live FIFO queue ─────────────── */

function LiveQueue({ queue, onPick, highlight, say }: { queue: Ticket[] | null; onPick: (c: string | null) => void; highlight: string | null; say: (t: 'ok' | 'danger', m: string) => void }) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const now = useNow(5000);
  async function resolve(t: Ticket) {
    setBusyId(t.id);
    try {
      await api.resolveTicket(t.id);
      say('ok', `${t.studentName} (${t.seat}) selesai dibantu.`);
    } catch (e) {
      say('danger', e instanceof Error ? e.message : 'Gagal menyelesaikan');
    } finally {
      setBusyId(null);
    }
  }
  return (
    <Card>
      <CardHead title="Antrian live" sub="Urut waktu panggil, yang paling lama di atas" />
      <ol className="space-y-2 p-3 sm:p-4" aria-live="polite">
        {queue === null && <Skeleton className="h-16" />}
        {queue?.length === 0 && <Empty title="Tidak ada tangan terangkat">Panggilan baru muncul di sini secara otomatis.</Empty>}
        {queue?.map((t) => {
          const long = now - t.createdAt > 5 * 60_000;
          return (
            <li key={t.id} className={cx('rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 rounded-sm border p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]', t.position === 1 ? 'border-hand-edge/50 bg-hand-soft' : 'border-line')}>
              <span className="num w-8 text-[18px] font-semibold">#{t.position}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.studentName}</p>
                <p className="text-[13px] text-ink-3">
                  Menunggu <Elapsed from={t.createdAt} className={cx('font-semibold', long ? 'text-hand-deep' : 'text-ink-2')} />
                </p>
              </div>
              <PcBadge code={t.seat} tone="hand" onClick={() => onPick(t.seat)} active={highlight === t.seat} label={`Sorot ${t.seat} di denah`} />
              <Button size="sm" variant="primary" onClick={() => resolve(t)} loading={busyId === t.id} icon={<Check className="size-4" aria-hidden />} className="col-span-full sm:col-span-1">
                Selesai
              </Button>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
