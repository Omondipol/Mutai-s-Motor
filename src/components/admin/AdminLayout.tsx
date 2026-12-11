import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CarFront,
  ExternalLink,
  HelpCircle,
  Inbox,
  LayoutDashboard,
  LogOut,
  Users,
} from 'lucide-react';
import type { AdminUserInfo } from '../../lib/admin-api';
import { cn } from '../../lib/format';
import { AppLink, useRouter } from '../../lib/router';

export function useAdminNoIndexMeta(title: string) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const existed = Boolean(meta);
    const previousContent = meta?.getAttribute('content') ?? '';

    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');

    return () => {
      document.title = previousTitle;
      if (meta) {
        if (existed) {
          meta.setAttribute('content', previousContent);
        } else {
          meta.remove();
        }
      }
    };
  }, [title]);
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  ownerOnly?: boolean;
  match: (pathname: string) => boolean;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    href: '/admin',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: LayoutDashboard,
    match: (p) => p === '/admin',
  },
  {
    href: '/admin/cars',
    label: 'Cars',
    shortLabel: 'Cars',
    icon: CarFront,
    match: (p) => p === '/admin/cars' || p.startsWith('/admin/cars/'),
  },
  {
    href: '/admin/enquiries',
    label: 'Inbox',
    shortLabel: 'Inbox',
    icon: Inbox,
    match: (p) => p === '/admin/enquiries',
  },
  {
    href: '/admin/staff',
    label: 'Team',
    shortLabel: 'Team',
    icon: Users,
    ownerOnly: true,
    match: (p) => p === '/admin/staff',
  },
  {
    href: '/admin/help',
    label: 'Help',
    shortLabel: 'Help',
    icon: HelpCircle,
    match: (p) => p === '/admin/help',
  },
];

interface AdminLayoutProps {
  user: AdminUserInfo;
  inboxBadgeCount?: number;
  onLogout: () => Promise<void>;
  loggingOut: boolean;
  pageTitle: string;
  children: React.ReactNode;
}

export function AdminLayout({
  user,
  inboxBadgeCount = 0,
  onLogout,
  loggingOut,
  pageTitle,
  children,
}: AdminLayoutProps) {
  const { pathname } = useRouter();
  const normalized = pathname.replace(/\/+$/, '') || '/admin';

  useAdminNoIndexMeta(`${pageTitle} | Mutai Motors Admin`);

  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.ownerOnly || user.role === 'owner',
  );

  return (
    <div className="min-h-screen bg-bone text-midnight flex flex-col">
      {/* Sticky Midnight top bar */}
      <header className="sticky top-0 z-40 bg-midnight text-bone border-b border-line-dark shadow-header">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AppLink
              href="/admin"
              className="inline-flex flex-col items-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass shrink-0"
            >
              <span className="font-heading font-semibold text-base sm:text-lg tracking-[-0.02em] text-white leading-none">
                Mutai Motors
              </span>
              <span className="mt-1 block h-[2px] w-10 bg-brass" aria-hidden="true" />
            </AppLink>
            <span className="hidden xs:inline-block text-xs font-medium uppercase tracking-[0.06em] px-2 py-1 rounded-[6px] bg-graphite border border-line-dark text-steel">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:flex flex-col items-end leading-tight pr-1">
              <span className="text-sm font-medium text-white">{user.name}</span>
              <span className="text-xs text-steel capitalize">{user.role}</span>
            </div>

            <AppLink
              href="/"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-[8px] border border-line-dark bg-graphite text-xs sm:text-sm font-medium text-bone hover:border-steel active:scale-[0.98] transition-transform duration-150"
              data-testid="admin-view-site"
            >
              <ExternalLink className="w-4 h-4 text-brass shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">View site</span>
            </AppLink>

            <button
              type="button"
              onClick={() => void onLogout()}
              disabled={loggingOut}
              data-testid="admin-logout-btn"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-[8px] border border-line-dark bg-midnight text-xs sm:text-sm font-medium text-bone hover:bg-graphite active:scale-[0.98] disabled:opacity-60 transition-transform duration-150 cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-steel shrink-0" aria-hidden="true" />
              <span>{loggingOut ? 'Logging out...' : 'Log out'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main layout: sidebar on lg+, content area */}
      <div className="mx-auto w-full max-w-[1280px] flex-1 flex">
        <aside
          aria-label="Admin navigation"
          className="hidden lg:flex lg:flex-col lg:w-60 shrink-0 border-r border-line bg-surface px-4 py-6"
        >
          <nav className="space-y-1.5">
            {visibleItems.map((item) => {
              const active = item.match(normalized);
              const Icon = item.icon;
              return (
                <AppLink
                  key={item.href}
                  href={item.href}
                  data-testid={`admin-nav-${item.shortLabel.toLowerCase()}`}
                  className={cn(
                    'flex items-center justify-between gap-3 min-h-[48px] px-3.5 rounded-[8px] text-sm font-medium active:scale-[0.985] transition-transform duration-150',
                    active
                      ? 'bg-midnight text-white'
                      : 'text-midnight hover:bg-bone',
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={cn('w-5 h-5 shrink-0', active ? 'text-brass' : 'text-ink-secondary')}
                      aria-hidden={true}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.href === '/admin/enquiries' && inboxBadgeCount > 0 ? (
                    <span
                      className={cn(
                        'inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-[6px] text-xs font-semibold tabular-nums',
                        active ? 'bg-signal text-white' : 'bg-signal text-white',
                      )}
                    >
                      {inboxBadgeCount}
                    </span>
                  ) : null}
                </AppLink>
              );
            })}
          </nav>

          <div className="mt-auto pt-6 border-t border-line">
            <p className="text-xs text-ink-secondary leading-relaxed">
              Changes you save here update the public Mutai Motors website straight away.
            </p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation bar — portaled so transforms never break fixed positioning */}
      {typeof document !== 'undefined'
        ? createPortal(
            <nav
              aria-label="Admin mobile navigation"
              data-testid="admin-mobile-nav"
              className="lg:hidden fixed inset-x-0 bottom-0 z-50 bg-midnight border-t border-line-dark shadow-header"
            >
              <div
                className={cn(
                  'grid h-16',
                  visibleItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4',
                )}
              >
                {visibleItems.map((item) => {
                  const active = item.match(normalized);
                  const Icon = item.icon;
                  return (
                    <AppLink
                      key={item.href}
                      href={item.href}
                      data-testid={`admin-mobile-nav-${item.shortLabel.toLowerCase()}`}
                      className={cn(
                        'relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium active:scale-95 transition-transform duration-150',
                        active ? 'text-white bg-graphite/80' : 'text-steel hover:text-white',
                      )}
                    >
                      <span className="relative">
                        <Icon
                          className={cn('w-5 h-5', active ? 'text-brass' : 'text-steel')}
                          aria-hidden={true}
                        />
                        {item.href === '/admin/enquiries' && inboxBadgeCount > 0 ? (
                          <span className="absolute -top-1.5 -right-2.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] bg-signal text-white text-[10px] font-bold tabular-nums">
                            {inboxBadgeCount}
                          </span>
                        ) : null}
                      </span>
                      <span>{item.shortLabel}</span>
                      {active ? (
                        <span
                          className="absolute top-0 inset-x-3 h-[2px] bg-signal"
                          aria-hidden="true"
                        />
                      ) : null}
                    </AppLink>
                  );
                })}
              </div>
            </nav>,
            document.body,
          )
        : null}
    </div>
  );
}
