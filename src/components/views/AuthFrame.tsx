import type { ReactNode } from 'react';
import { Wordmark, cx } from '../ui/primitives';

/** A still piece of the product for the side panel: Lab 3.2 with two hands up, and the ticket one student sees. */
const DEMO: ('e' | 'o' | 'm' | number)[] = [
  'm', 1, 'e', 'o', 'm', 'e',
  'm', 'm', 'm', 'o', 'o', 'e',
  'o', 2, 'm', 'o', 'e', 'e',
  'e', 'o', 'm', 'e', 'o', 'e',
];

function ProductPeek() {
  return (
    <div aria-hidden className="w-full max-w-[400px]">
      <div className="rounded-md bg-surface p-4 text-ink shadow-pop">
        <div className="mb-3 flex justify-between text-[11.5px] font-semibold text-ink-2">
          <span>Pintu masuk</span>
          <span>Meja asisten</span>
        </div>
        <div className="grid grid-cols-[repeat(3,1fr)_12px_repeat(3,1fr)] gap-1.5">
          {DEMO.map((s, i) => {
            const col = i % 6;
            return [
              col === 3 ? <span key={`a${i}`} className="aisle-v" /> : null,
              <span
                key={i}
                className={cx(
                  'relative aspect-[1.15] rounded-[5px] border',
                  typeof s === 'number' && 'border-hand-edge bg-hand',
                  s === 'm' && 'border-brand bg-brand',
                  s === 'o' && 'border-line-2 bg-stone-soft',
                  s === 'e' && 'border-dashed border-line-2',
                )}
              >
                {typeof s === 'number' && (
                  <span className="num absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-ink text-[9px] text-white">{s}</span>
                )}
              </span>,
            ];
          })}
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
        <a href="/" className="flex min-h-11 w-fit items-center gap-3 rounded-sm focus-visible:outline-white" aria-label="Asprak Queue, beranda">
          <img src="/logo-if.png" alt="" width={44} height={44} className="rounded-sm" />
          <span className="leading-tight">
            <span className="block text-[17px] font-bold">Asprak Queue</span>
            <span className="block text-[13px] text-white/75">Lab Informatika · Telkom University</span>
          </span>
        </a>

        <div className="max-w-[460px]">
          <p className="text-[34px] font-bold leading-[1.12] tracking-[-0.025em] xl:text-[38px]">
            Antrian bantuan dan denah kursi untuk praktikum di Lab 3.2.
          </p>
          <p className="mt-4 max-w-[400px] text-[16px] leading-relaxed text-white/80">
            Praktikan memanggil Asprak dari kursinya. Asprak melihat siapa yang menunggu, urut sesuai waktu panggil.
          </p>
          <div className="mt-10">
            <ProductPeek />
          </div>
        </div>

        <p className="text-[13px] text-white/70">24 PC · 4 jalur · antrian FIFO per Asprak</p>
      </aside>

      <div className="flex flex-col bg-surface px-4 py-6 sm:px-8 lg:justify-center lg:py-10">
        <a href="/" className="mb-10 flex min-h-11 w-fit items-center rounded-sm lg:hidden" aria-label="Asprak Queue, beranda">
          <Wordmark />
        </a>
        <div id="main" className="mx-auto w-full max-w-[400px]">
          {children}
        </div>
      </div>
    </div>
  );
}
