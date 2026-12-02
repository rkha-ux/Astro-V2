import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ───────────── Button: one primary, one secondary, plus text actions ───────────── */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white enabled:hover:bg-brand-hover enabled:active:bg-brand-deep',
  secondary: 'bg-surface text-ink border border-line-2 enabled:hover:border-ink-3 enabled:hover:bg-brand-tint',
  ghost: 'text-ink-2 enabled:hover:bg-paper-2 enabled:hover:text-ink',
  danger: 'text-danger enabled:hover:bg-danger-soft',
};
const sizes: Record<Size, string> = {
  // every size is 44px tall on a phone
  sm: 'h-11 sm:h-9 px-3 text-[13.5px] gap-1.5',
  md: 'h-11 px-4 text-[14.5px] gap-2',
  lg: 'h-12 px-5 text-[15.5px] gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, block, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex select-none items-center justify-center whitespace-nowrap rounded-sm font-semibold',
        'transition-[transform,background-color,border-color,color] duration-100 ease-out',
        'enabled:hover:-translate-y-px enabled:active:translate-y-px',
        'disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

/* ───────────── Card ───────────── */

export function Card({ className, children, as: Tag = 'section', ...rest }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' } & Record<string, unknown>) {
  return (
    <Tag className={cx('rounded-md border border-line bg-surface shadow-card', className)} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHead({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={cx('flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line px-4 py-3.5 sm:px-5', className)}>
      <div className="min-w-0">
        <h2 className="text-[16.5px] font-bold">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

/* ───────────── PC badge ───────────── */

type PcTone = 'neutral' | 'brand' | 'hand' | 'muted';
const pcTones: Record<PcTone, string> = {
  neutral: 'bg-paper-2 text-ink border border-line-2',
  brand: 'bg-brand text-white border border-brand',
  hand: 'bg-hand text-ink border border-hand-edge',
  muted: 'bg-transparent text-ink-3 border border-dashed border-line-2',
};

export function PcBadge({ code, tone = 'neutral', size = 'sm', onClick, active, label }: { code: string | null | undefined; tone?: PcTone; size?: 'sm' | 'lg'; onClick?: () => void; active?: boolean; label?: string }) {
  const cls = cx(
    'num inline-flex items-center justify-center rounded-xs font-semibold leading-none',
    size === 'lg' ? 'h-11 px-3.5 text-[18px]' : 'h-7 px-2 text-[12.5px]',
    code ? pcTones[tone] : pcTones.muted,
    active && 'outline-2 outline-offset-2 outline-ink',
  );
  const text = code ?? '—';
  if (onClick)
    return (
      <button type="button" onClick={onClick} aria-pressed={active} aria-label={label ?? `Sorot ${text} di denah`} className={cx(cls, 'h-11 min-w-[68px] transition-transform hover:-translate-y-px active:translate-y-px sm:h-8')}>
        {text}
      </button>
    );
  return <span className={cls}>{text}</span>;
}

/* ───────────── Status chips & dots ───────────── */

export function Pill({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'hand' | 'brand' | 'ok'; children: ReactNode; className?: string }) {
  const t = {
    neutral: 'bg-paper-2 text-ink-2',
    hand: 'bg-hand-soft text-hand-deep',
    brand: 'bg-brand-soft text-brand-deep',
    ok: 'bg-ok-soft text-ok',
  }[tone];
  return <span className={cx('inline-flex h-7 items-center gap-1.5 rounded-xs px-2.5 text-[12.5px] font-semibold', t, className)}>{children}</span>;
}

export function Dot({ tone = 'hand', pulse }: { tone?: 'hand' | 'brand' | 'ok' | 'stone'; pulse?: boolean }) {
  const c = { hand: 'bg-hand', brand: 'bg-brand', ok: 'bg-ok', stone: 'bg-stone' }[tone];
  return <span aria-hidden className={cx('inline-block size-2 shrink-0 rounded-full', c, pulse && 'ring-pulse')} />;
}

/* ───────────── Form fields ───────────── */

const inputBase =
  'w-full rounded-sm border bg-surface text-ink placeholder:text-ink-3/75 transition-[border-color,box-shadow] ' +
  'hover:border-ink-3 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand/30';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string | null;
  mono?: boolean;
  trailing?: ReactNode;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, hint, error, mono, trailing, className, id, ...rest }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  const describedBy = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1.5 block text-[13.5px] font-semibold text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fid}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cx(inputBase, 'h-11 px-3 text-[15px]', error ? 'border-danger' : 'border-line-2', mono && 'num text-[14px]', !!trailing && 'pr-12')}
          {...rest}
        />
        {trailing && <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${fid}-err`} className="mt-1.5 text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="mt-1.5 text-[13px] text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputBase, 'select-chevron h-11 min-w-0 border-line-2 pl-3 pr-8 text-[14px] font-medium', className)} {...rest}>
      {children}
    </select>
  );
}

/* ───────────── Notice ───────────── */

export function Notice({ tone = 'danger', children }: { tone?: 'danger' | 'ok' | 'neutral'; children: ReactNode }) {
  const t = {
    danger: 'border-danger/25 bg-danger-soft text-danger',
    ok: 'border-ok/25 bg-ok-soft text-ok',
    neutral: 'border-line bg-surface text-ink-2',
  }[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('rounded-sm border px-3.5 py-2.5 text-[14px] font-medium shadow-card', t)}>
      {children}
    </div>
  );
}

/* ───────────── Logo: the client's own IF mark ───────────── */

export function LogoMark({ size = 36 }: { size?: number }) {
  return <img src="/logo-if.png" alt="" width={size} height={size} className="shrink-0 rounded-xs" style={{ width: size, height: size }} />;
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[15.5px] font-bold tracking-[-0.01em]">Asprak Queue</span>
        <span className="block text-[12px] text-ink-3">Lab Informatika</span>
      </span>
    </span>
  );
}

/* ───────────── Empty state ───────────── */

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-6 py-10 text-center">
      <p className="text-[15px] font-semibold">{title}</p>
      {children && <p className="max-w-xs text-[14px] text-ink-3">{children}</p>}
    </div>
  );
}
