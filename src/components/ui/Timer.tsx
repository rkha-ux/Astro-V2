import { clock, useNow } from '../../lib/hooks';
import { cx } from './primitives';

/**
 * Poppins has no tabular figures ("1" is much narrower than "0"), so a running clock would
 * shift sideways every second. Each digit gets a fixed-width slot instead; screen readers
 * get the plain text from the wrapper's aria-label.
 */
function SteadyDigits({ text }: { text: string }) {
  return (
    <span aria-hidden className="whitespace-nowrap">
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="inline-block w-[0.64em] text-center">
            {ch}
          </span>
        ) : (
          <span key={i} className="inline-block w-[0.32em] text-center">
            {ch}
          </span>
        ),
      )}
    </span>
  );
}

/** Session countdown on a deep indigo panel; turns marigold in the last 15 minutes. */
export function Countdown({ endsAt, label = 'Sisa waktu praktikum', className }: { endsAt: number | null | undefined; label?: string; className?: string }) {
  const now = useNow(1000);
  const left = endsAt ? Math.max(0, (endsAt - now) / 1000) : null;
  const low = left !== null && left < 15 * 60;
  const over = left === 0;
  const text = left === null ? '--:--:--' : clock(left, true);
  return (
    <div className={cx('rounded-md bg-brand-deep px-4 py-3 text-white sm:px-5', className)} role="timer" aria-live="off" aria-label={`${label}: ${left === null ? 'memuat' : text}`}>
      <p className="text-[13px] font-medium text-white/80">{label}</p>
      <p className={cx('mt-1 text-[24px] font-medium leading-none', over ? 'text-white/60' : low ? 'text-hand' : 'text-white')}>
        <SteadyDigits text={text} />
      </p>
      {over && <p className="mt-1 text-[12.5px] text-white/80">Waktu sesi habis</p>}
    </div>
  );
}

/** Live elapsed time since `from`, mm:ss. */
export function Elapsed({ from, className }: { from: number; className?: string }) {
  const now = useNow(1000);
  const text = clock((now - from) / 1000);
  return (
    <span className={className} aria-label={text}>
      <SteadyDigits text={text} />
    </span>
  );
}
