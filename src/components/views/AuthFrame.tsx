import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

/** The landing page; the back link and the logos lead here. */
const HOME = '/landing/a';
import { Wordmark, cx } from '../ui/primitives';

/** A still piece of the product for the side panel: the lab's 5 columns of 10 seats with two hands up,
 *  and the ticket one student sees. Seats 1 and 2 are not used. */
type PeekSeat = 'off' | 'empty' | 'group' | 'other' | number;
const PEEK: PeekSeat[] = Array.from({ length: 50 }, (_, i) => {
  const n = i + 1;
  if (n <= 2) return 'off';
  if (n === 4) return 1; // hands up, with their queue number
  if (n === 8) return 2;
  if ([3, 5, 7, 9].includes(n)) return 'group';
  if ((n >= 11 && n <= 16) || (n >= 21 && n <= 26)) return 'other';
  return 'empty';
});

function ProductPeek() {
  return (
    <div aria-hidden className="w-full max-w-[400px]">
      <div className="rounded-md bg-surface p-4 text-ink shadow-pop">
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }, (_, c) => (
            <div key={c} className="grid gap-1">
              <span className="pb-0.5 text-center text-[10.5px] font-semibold text-ink-3">Kolom {c + 1}</span>
              {PEEK.slice(c * 10, c * 10 + 10).map((s, r) => (
                <span
                  key={r}
                  className={cx(
                    'relative h-[14px] rounded-[3px] border',
                    typeof s === 'number' && 'border-hand-edge bg-hand',
                    s === 'group' && 'border-brand bg-brand',
                    s === 'other' && 'border-line-2 bg-stone-soft',
                    s === 'empty' && 'border-line-2 bg-surface',
                    s === 'off' && 'border-line-2 bg-[repeating-linear-gradient(135deg,var(--color-line-2)_0_2px,transparent_2px_4px)]',
                  )}
                >
                  {typeof s === 'number' && (
                    <span className="num absolute -right-1.5 top-1/2 grid size-4 -translate-y-1/2 place-items-center rounded-full bg-ink text-[9px] text-white">{s}</span>
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-auto mt-3 w-[230px] rounded-md bg-surface p-3.5 text-ink shadow-pop">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] font-semibold text-ink-2">Posisi antrian</span>
          <span className="num text-[13px] text-ink-3">02:14</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="num text-[34px] font-semibold leading-none tracking-[-0.04em]">#2</span>
          <span className="num rounded-xs border border-brand bg-brand px-2 py-1 text-[13px] font-semibold text-white">PC-08</span>
        </div>
      </div>
    </div>
  );
}

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)]">
      <aside className="hidden flex-col justify-between bg-brand-deep px-10 py-9 text-white lg:flex xl:px-14">
        <a href={HOME} className="flex min-h-11 w-fit items-center gap-3 rounded-sm focus-visible:outline-white" aria-label="Asprak Queue, beranda">
          <img src="/logo-if.png" alt="" width={44} height={44} className="rounded-sm" />
          <span className="leading-tight">
            <span className="block text-[17px] font-bold">Asprak Queue</span>
            <span className="block text-[13px] text-white/75">Lab Informatika · Telkom University</span>
          </span>
        </a>

        <div className="max-w-[460px]">
          <p className="text-[34px] font-bold leading-[1.12] tracking-[-0.025em] xl:text-[38px]">
            Antrian bantuan dan denah kursi untuk praktikum Informatika.
          </p>
          <p className="mt-4 max-w-[400px] text-[16px] leading-relaxed text-white/80">
            Praktikan memanggil Asprak dari kursinya. Asprak melihat siapa yang menunggu, urut sesuai waktu panggil.
          </p>
          <div className="mt-10">
            <ProductPeek />
          </div>
        </div>

        <p className="text-[13px] text-white/70">50 kursi · 5 kolom · antrian FIFO per Asprak</p>
      </aside>

      <div className="flex flex-col bg-surface px-4 py-6 sm:px-8 lg:justify-center lg:py-10">
        <a href={HOME} className="mb-6 flex min-h-11 w-fit items-center rounded-sm lg:hidden" aria-label="Asprak Queue, beranda">
          <Wordmark />
        </a>
        <div id="main" className="mx-auto w-full max-w-[400px]">
          <a
            href={HOME}
            className="group -ml-2 mb-6 inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-[14px] font-semibold text-ink-2 transition-colors hover:text-brand"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
            Kembali ke beranda
          </a>
          {children}
        </div>
      </div>
    </div>
  );
}
