import type { ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { api, auth } from '../../lib/api';
import type { User } from '../../lib/types';
import { Wordmark } from './primitives';

const ROLE_LABEL = { praktikan: 'Praktikan', asprak: 'Asprak', aslab: 'Asst. Lab' } as const;

export function AppShell({ user, children }: { user: User | null; children: ReactNode }) {
  const logout = async () => {
    await api.logout().catch(() => {}); // revoke the token on the server; sign out locally either way
    auth.clear();
    window.location.href = '/login';
  };
  const initials = user?.name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('');
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
          <a href="/" className="flex h-11 items-center rounded-sm" aria-label="Asprak Queue, beranda">
            <Wordmark />
          </a>
          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden text-right leading-tight sm:block">
                <p className="text-[14px] font-semibold">{user.name}</p>
                <p className="text-[12.5px] text-ink-3">
                  {ROLE_LABEL[user.role]} · <span className="num">{user.nim}</span>
                </p>
              </div>
              <span aria-hidden className="grid size-9 place-items-center rounded-full bg-brand-soft text-[13px] font-bold text-brand-deep">
                {initials}
              </span>
              <button
                onClick={logout}
                className="flex h-11 items-center gap-1.5 rounded-sm px-2.5 text-[13.5px] font-semibold text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden md:inline">Keluar</span>
                <span className="sr-only md:hidden">Keluar</span>
              </button>
            </div>
          )}
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6">
        {children}
      </main>
    </div>
  );
}

/** Loading placeholder block. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-sm bg-paper-2 ${className}`} />;
}
