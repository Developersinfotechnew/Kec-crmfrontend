'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';

import { useSession } from '../session';
import { SUITE_LABELS } from '@/lib/types';
import type { SuiteCatalogue } from '@/lib/types';

/**
 * CRM dashboard shell.
 *
 * A dark brand rail on the left holding the module nav; a top bar with the
 * signed-in user; content on the right. The sidebar is driven by the API nav
 * catalogue, not a hardcoded list. Adding a module is a row in nav.seed.ts,
 * never an edit here.
 *
 * The CRM is a single app in one suite, so there is no service-line tab row
 * and no project scope switcher — the pipeline is the whole app.
 */

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, catalogue, loading, logout, can } = useSession();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  // The CRM catalogue is one suite. A deep link into any group just renders
  // it; there is no suite tab to fall out of.
  const active: SuiteCatalogue | undefined =
    catalogue.length > 0 ? catalogue[0] : undefined;

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center" style={{ background: 'var(--canvas)' }}>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>
          Loading…
        </p>
      </div>
    );
  }

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[244px_1fr]">
      {/* ---- brand rail ---- */}
      <aside
        className="no-print flex flex-col lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"
        style={{ background: 'var(--rail)', color: 'var(--rail-text)' }}
      >
        <div className="px-[18px] pt-[12px] pb-[14px]" style={{ borderBottom: '1px solid var(--rail-line)' }}>
          <div className="flex items-center gap-[10px]">
            <Image
              src="/images/logo/logo.png"
              alt="KEC Agritech logo"
              width={80}
              height={50}
              priority
              className="h-[50px] w-[80px] rounded-md object-contain"
            />
            <div>
              <h1 className="m-0 text-[15px] font-semibold tracking-tight text-white">
                KEC Agritech
              </h1>
              <p className="mt-[1px] text-[11px]" style={{ color: 'var(--rail-muted)' }}>
                CRM Suite
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-2.5 pt-3 pb-6" aria-label="Modules">
          {active?.groups.map((group) => (
            <div key={group.group}>
              <div className="px-2.5 pt-3.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--rail-faint)' }}>
                {group.group.toUpperCase()}
              </div>
              {group.items.map((item) => {
                const isActive = pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className="mb-px flex items-center justify-between gap-2 rounded-md px-[9px] py-[8px] text-[15px] font-semibold no-underline"
                    style={
                      isActive
                        ? { background: 'var(--accent)', color: '#fff', fontWeight: 700 }
                        : { color: 'var(--rail-text)' }
                    }
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* quick shortcuts — access admin, gated on admin:approve */}
        {user?.permissions.includes('admin:approve') ? (
          <div className="mt-2 border-t px-2.5 pt-2 pb-4" style={{ borderColor: 'var(--rail-line)' }}>
            <div className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--rail-faint)' }}>
              Admin
            </div>
            <Link
              href="/admin/access"
              className="flex items-center gap-2 rounded-md px-[9px] py-[8px] text-[15px] font-semibold no-underline"
              style={
                pathname === '/admin/access'
                  ? { background: 'var(--accent)', color: '#fff', fontWeight: 700 }
                  : { color: 'var(--rail-text)' }
              }
            >
              <span>Access admin</span>
            </Link>
            <Link
              href="/admin/registers"
              className="flex items-center gap-2 rounded-md px-[9px] py-[7px] text-[13.2px] no-underline"
              style={
                pathname === '/admin/registers'
                  ? { background: 'var(--accent)', color: '#fff', fontWeight: 700 }
                  : { color: 'var(--rail-text)' }
              }
            >
              <span>Register designer</span>
            </Link>
          </div>
        ) : null}
      </aside>

      {/* ---- main column ---- */}
      <div className="flex min-w-0 flex-col">
        <header
          className="no-print sticky top-0 z-40 flex h-[60px] items-center justify-between gap-4 px-6"
          style={{ background: 'var(--panel)', borderBottom: '1px solid var(--line)' }}
        >
          <div className="text-[12.5px]" style={{ color: 'var(--muted)' }}>
            <b className="font-semibold" style={{ color: 'var(--text)' }}>
              {SUITE_LABELS[active?.suite ?? 'shared'] ?? 'CRM'}
            </b>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden rounded-md px-3 py-[7px] text-[12px] font-medium md:block"
              style={{ border: '1px solid var(--line)', background: 'var(--panel)', color: 'var(--text)' }}
            >
              Export / print
            </button>

            <div className="flex items-center gap-2.5 rounded-md py-1 pl-2 pr-1" style={{ border: '1px solid var(--line)', background: 'var(--panel-2)' }}>
              <div
                className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full text-[12px] font-semibold text-white"
                style={{ background: 'var(--accent)' }}
                title={user.name}
              >
                {initials}
              </div>
              <div className="leading-tight">
                <div className="text-[12.5px] font-semibold" style={{ color: 'var(--text)' }}>{user.name}</div>
                <div className="text-[11px]" style={{ color: 'var(--muted)' }}>{user.role}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-md px-2.5 py-1.5 text-[12px] font-medium"
              style={{ border: '1px solid var(--line)', color: 'var(--text)', background: 'var(--panel)' }}
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] flex-1 px-6 pt-5 pb-14">{children}</main>
      </div>
    </div>
  );
}
