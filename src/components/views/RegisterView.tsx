import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { Button, Field, Notice } from '../ui/primitives';
import { AuthFrame } from './AuthFrame';

type Form = { name: string; nim: string; email: string; password: string; confirm: string };
const DOMAIN = '@student.telkomuniversity.ac.id';

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!f.name.trim()) e.name = 'Nama lengkap wajib diisi';
  if (!/^\d{10,12}$/.test(f.nim.trim())) e.nim = 'NIM harus 10–12 digit angka';
  if (!f.email.trim()) e.email = 'Email wajib diisi';
  else if (!f.email.trim().toLowerCase().endsWith(DOMAIN)) e.email = `Gunakan email kampus ${DOMAIN}`;
  if (f.password.length < 8) e.password = 'Minimal 8 karakter';
  if (f.confirm !== f.password || !f.confirm) e.confirm = 'Password tidak sama';
  return e;
}

export default function RegisterView() {
  const [f, setF] = useState<Form>({ name: '', nim: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = { ...f, [k]: e.target.value };
    setF(next);
    if (touched) setErrors(validate(next));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    const v = validate(f);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setError(null);
    try {
      await api.register({ name: f.name.trim(), nim: f.nim.trim(), email: f.email.trim(), password: f.password });
      window.location.href = `/login?nim=${encodeURIComponent(f.nim.trim())}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pendaftaran gagal');
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <h1 className="text-[28px] font-bold">Buat akun praktikan</h1>
      <p className="mt-1.5 text-[15.5px] text-ink-2">Satu akun untuk semua sesi praktikum di Lab Informatika.</p>

      <form onSubmit={submit} noValidate className="mt-8 space-y-4">
        <Field label="Nama Lengkap" name="name" autoComplete="name" placeholder="Nama sesuai KRS" value={f.name} onChange={set('name')} error={errors.name} />
        <Field label="NIM" name="nim" inputMode="numeric" autoComplete="off" placeholder="103012440002" mono value={f.nim} onChange={set('nim')} error={errors.nim} />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder={`nama${DOMAIN}`} value={f.email} onChange={set('email')} error={errors.email} hint="Hanya email kampus yang diterima." />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" name="password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} error={errors.password} hint="Minimal 8 karakter" />
          <Field label="Konfirmasi Password" name="confirm" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} />
        </div>

        {error && <Notice>{error}</Notice>}

        <Button type="submit" variant="primary" size="lg" block loading={busy} className="!mt-6">
          Daftar
        </Button>
      </form>

      <p className="mt-8 text-[14.5px] text-ink-2">
        Sudah punya akun?{' '}
        <a href="/login" className="inline-flex h-11 items-center font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand">
          Masuk
        </a>
      </p>
    </AuthFrame>
  );
}
