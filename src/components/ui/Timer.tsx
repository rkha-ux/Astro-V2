import { clock, useNow } from '../../lib/hooks';
import { cx } from './primitives';

/** Session countdown on a deep indigo panel; turns marigold in the last 15 minutes. */
export function Countdown({ endsAt, label = 'Sisa waktu praktikum', className }: { endsAt: number | null | undefined; label?: string; className?: string }) {
  const now = useNow(1000);
  const left = endsAt ? Math.max(0, (endsAt - now) / 1000) : null;
  const low = left !== null && left < 15 * 60;
  const over = left === 0;
  return (
    <div className={cx('rounded-md bg-brand-deep px-4 py-3 text-white sm:px-5', className)} role="timer" aria-live="off" aria-label={`${label}: ${left === null ? 'memuat' : clock(left, true)}`}>
      <p className="text-[13px] font-medium text-white/80">{label}</p>
      <p className={cx('num mt-1 text-[24px] font-medium leading-none tracking-[-0.02em]', over ? 'text-white/60' : low ? 'text-hand' : 'text-white')}>
        {left === null ? '--:--:--' : clock(left, true)}
      </p>
      {over && <p className="mt-1 text-[12.5px] text-white/80">Waktu sesi habis</p>}
    </div>
  );
}

/** Live elapsed time since `from`, mm:ss. */
export function Elapsed({ from, className }: { from: number; className?: string }) {
  const now = useNow(1000);
  return <span className={cx('num', className)}>{clock((now - from) / 1000)}</span>;
}
