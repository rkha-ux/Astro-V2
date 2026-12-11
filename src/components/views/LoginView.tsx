import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, GraduationCap, ShieldCheck, UserCog } from 'lucide-react';
import { api, auth, dashboardPath, isMock } from '../../lib/api';
import type { Role } from '../../lib/types';
import { Button, Field, Notice, cx } from '../ui/primitives';
import { AuthFrame } from './AuthFrame';

/** Seed accounts exist in the mock and in the FastAPI backend; set PUBLIC_SHOW_DEMO=false to hide the fill button. */
/** Same as SEED_PASSWORD in mock-server.ts and the FastAPI seed. */
const DEMO_PASSWORD = 'praktikum';
const SHOW_DEMO = import.meta.env.PUBLIC_SHOW_DEMO !== 'false';

const ROLES: { id: Role; label: string; icon: typeof GraduationCap; idLabel: string; placeholder: string; demo: string }[] = [
  { id: 'praktikan', label: 'Praktikan', icon: GraduationCap, idLabel: 'NIM', placeholder: '103012440008', demo: '103012440008' },
  { id: 'asprak', label: 'Asprak', icon: UserCog, idLabel: 'Kode Asprak', placeholder: 'RZP', demo: 'RZP' },
  { id: 'aslab', label: 'Asst. Lab', icon: ShieldCheck, idLabel: 'ID Staf', placeholder: 'ASLAB01', demo: 'ASLAB01' },
];

export default function LoginView() {
  const [role, setRole] = useState<Role>('praktikan');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<{ userId?: string; password?: string }>({});
  const [welcome, setWelcome] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const nim = p.get('nim');
    if (nim) {
      setUserId(nim);
      setWelcome('Akun berhasil dibuat. Masuk dengan NIM dan password kamu.');
    }
  }, []);

  const r = ROLES.find((x) => x.id === role)!;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const fe: typeof fieldErr = {};
    if (!userId.trim()) fe.userId = `${r.idLabel} wajib diisi`;
    if (!password) fe.password = 'Password wajib diisi';
    setFieldErr(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.login({ userId: userId.trim(), password, role });
      auth.set(res);
      window.location.href = dashboardPath(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk');
      setBusy(false);
    }
  }

  // Filled at once (no async import), so pressing "Masuk" right after always sends the demo values.
  function fillDemo() {
    setUserId(r.demo);
    setPassword(DEMO_PASSWORD);
    setFieldErr({});
    setError(null);
  }

  return (
    <AuthFrame>
      <h1 className="text-[28px] font-bold">Masuk ke Asprak Queue</h1>
      <p className="mt-1.5 text-[15.5px] text-ink-2">Kelola antrian bantuan dan kursi praktikum.</p>

      <form onSubmit={submit} noValidate className="mt-8 space-y-5">
        <fieldset>
          <legend className="mb-1.5 text-[13.5px] font-semibold">Masuk sebagai</legend>
          <div role="radiogroup" aria-label="Peran" className="grid grid-cols-3 gap-1 rounded-sm bg-paper-2 p-1">
            {ROLES.map((x) => {
              const on = x.id === role;
              const Icon = x.icon;
              return (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setRole(x.id);
                    setError(null);
                  }}
                  className={cx(
                    'flex h-11 items-center justify-center gap-1.5 rounded-xs text-[14px] font-semibold transition-colors',
                    on ? 'bg-surface text-brand shadow-card ring-1 ring-line-2' : 'text-ink-2 hover:text-ink',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {x.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {welcome && <Notice tone="ok">{welcome}</Notice>}

        <Field
          label={role === 'praktikan' ? 'User ID / NIM' : `User ID / ${r.idLabel}`}
          name="userId"
          autoComplete="username"
          inputMode={role === 'praktikan' ? 'numeric' : 'text'}
          placeholder={r.placeholder}
          mono
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          error={fieldErr.userId}
        />
        <Field
          label="Password"
          name="password"
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErr.password}
          trailing={
            <button type="button" onClick={() => setShow((s) => !s)} className="grid size-11 place-items-center rounded-xs text-ink-3 hover:text-ink" aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />

        {error && <Notice>{error}</Notice>}

        <Button type="submit" variant="primary" size="lg" block loading={busy} icon={!busy && <ArrowRight className="size-4 order-last" aria-hidden />}>
          Masuk ke Sistem
        </Button>
      </form>

      {(isMock || SHOW_DEMO) && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-sm bg-paper px-3 py-1">
          <p className="text-[13px] text-ink-3">{isMock ? 'Server demo aktif.' : 'Akun demo tersedia.'}</p>
          <button type="button" onClick={fillDemo} className="h-11 shrink-0 rounded-xs px-1 text-[13.5px] font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">
            Isi akun demo {r.label}
          </button>
        </div>
      )}

      <p className="mt-8 text-[14.5px] text-ink-2">
        Belum punya akun?{' '}
        <a href="/register" className="inline-flex h-11 items-center font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">
          Daftar
        </a>
      </p>
    </AuthFrame>
  );
}
