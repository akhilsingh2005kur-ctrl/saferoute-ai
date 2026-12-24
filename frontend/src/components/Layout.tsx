import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity, Bell, Bus, CalendarCheck, FileBarChart2, GraduationCap, LogOut, Map as MapIcon,
  Menu, Moon, RefreshCw, Route as RouteIcon, Settings, ShieldAlert, Sun, UserCog, X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { cx, initials } from './ui';
import logo from '../assets/logo.svg';

export type PageId =
  | 'overview' | 'fleet' | 'routes' | 'trips' | 'incidents' | 'notifications'
  | 'reports' | 'buses' | 'drivers' | 'students' | 'settings';

export const NAV: { group: string; items: { id: PageId; label: string; icon: ReactNode }[] }[] = [
  {
    group: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: <Activity size={16} /> },
      { id: 'fleet', label: 'Live Fleet', icon: <MapIcon size={16} /> },
      { id: 'routes', label: 'Routes', icon: <RouteIcon size={16} /> },
      { id: 'trips', label: 'Trips', icon: <CalendarCheck size={16} /> },
      { id: 'incidents', label: 'Incidents', icon: <ShieldAlert size={16} /> },
      { id: 'notifications', label: 'Notifications', icon: <Bell size={16} /> },
    ],
  },
  {
    group: 'Management',
    items: [
      { id: 'buses', label: 'Buses', icon: <Bus size={16} /> },
      { id: 'drivers', label: 'Drivers', icon: <UserCog size={16} /> },
      { id: 'students', label: 'Students', icon: <GraduationCap size={16} /> },
      { id: 'reports', label: 'Reports & Analytics', icon: <FileBarChart2 size={16} /> },
      { id: 'settings', label: 'Settings', icon: <Settings size={16} /> },
    ],
  },
];

const PAGE_DESCRIPTIONS: Record<PageId, string> = {
  overview: 'Mission control for buses, drivers, students and live alerts.',
  fleet: 'Live GPS, route deviation and trip control.',
  routes: 'Plan routes, stops, average durations and alert thresholds.',
  trips: 'Schedule, monitor and close trips.',
  incidents: 'AI-assisted triage with administrator review.',
  notifications: 'Send announcements and review your account alerts.',
  reports: 'Historical trip performance with CSV export.',
  buses: 'Vehicles available for scheduling.',
  drivers: 'Registered driver accounts and licences.',
  students: 'Students linked to parent accounts and pickup stops.',
  settings: 'Theme, integrations, security model and links.',
};

export default function Layout({ page, setPage, children }: {
  page: PageId; setPage: (p: PageId) => void; children: ReactNode;
}) {
  const { session, data, dark, setDark, signOut, refresh } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [spin, setSpin] = useState(false);
  const isAdmin = session?.role === 'admin';
  const unread = data.notifications.filter(n => !n.read_at).length;
  const openIncidents = data.incidents.filter(i => !i.reviewed).length;
  const profile = data.profiles.find(p => p.id === session?.userId);
  const displayName = profile?.full_name ?? session?.email ?? 'Account';

  const activeItem = NAV.flatMap(g => g.items).find(i => i.id === page);
  const title = isAdmin ? activeItem?.label ?? 'Overview'
    : session?.role === 'parent' ? 'Parent Safety Hub' : 'Driver Console';
  const subtitle = isAdmin ? PAGE_DESCRIPTIONS[page]
    : session?.role === 'parent' ? 'Live journey updates for your children' : 'Trips, check-ins and incident reporting';

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const manualRefresh = async () => {
    setSpin(true);
    try { await refresh(); } finally { window.setTimeout(() => setSpin(false), 500); }
  };

  return (
    <div className="app-bg flex min-h-screen text-navy-900 dark:text-slate-100">
      {isAdmin && (
        <div
          className={cx(
            'fixed inset-0 z-30 bg-navy-950/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
            menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {isAdmin && (
        <aside className={cx(
          'fixed inset-y-0 left-0 z-40 flex w-[272px] max-w-[86vw] flex-col overflow-hidden rounded-r-3xl border-r border-white/[0.06] bg-[linear-gradient(180deg,#071021_0%,#081630_50%,#0a1a3a_100%)] text-slate-200 shadow-2xl transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:rounded-none lg:shadow-none',
          menuOpen ? 'translate-x-0' : '-translate-x-full',
        )} aria-label="Main navigation">
          <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-violet-600/20 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-grid-light opacity-40" />

          <div className="relative flex h-[72px] shrink-0 items-center gap-3 px-5">
            <img src={logo} alt="SafeRoute AI logo" className="h-10 w-10 rounded-2xl shadow-glow" />
            <div className="min-w-0 leading-tight">
              <p className="font-display text-[15px] font-extrabold tracking-tight text-white">SafeRoute <span className="text-gradient">AI</span></p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">School transit safety</p>
            </div>
            <button type="button" className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
          </div>

          <nav className="relative flex-1 overflow-y-auto scrollbar-thin px-3.5 py-4">
            {NAV.map(group => (
              <div key={group.group} className="mb-6 last:mb-0">
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{group.group}</p>
                <div className="space-y-1">
                  {group.items.map(item => {
                    const active = page === item.id;
                    const count = item.id === 'incidents' ? openIncidents : 0;
                    return (
                      <button key={item.id} type="button" onClick={() => { setPage(item.id); setMenuOpen(false); }}
                        aria-current={active ? 'page' : undefined}
                        className={cx(
                          'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-semibold transition-all duration-200',
                          active
                            ? 'bg-gradient-to-r from-brand-600 to-indigo-500/80 text-white shadow-[0_12px_26px_-12px_rgba(59,130,246,.95)]'
                            : 'text-slate-400 hover:bg-white/[0.06] hover:text-white',
                        )}>
                        {active && <span className="absolute -left-3.5 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-cyan-300" />}
                        <span className={cx(
                          'grid h-7 w-7 place-items-center rounded-lg transition',
                          active ? 'bg-white/15 text-white' : 'bg-white/[0.04] text-slate-400 group-hover:text-blue-200',
                        )}>{item.icon}</span>
                        <span className="flex-1 truncate">{item.label}</span>
                        {count > 0 && (
                          <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">{count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="relative shrink-0 space-y-3 border-t border-white/[0.06] p-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.04] px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-white">Realtime sync</p>
                  <p className="text-[10px] text-slate-400">Supabase · PostgreSQL RLS</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-inset ring-emerald-400/20">Live</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-500 text-xs font-bold text-white shadow-md">
                {initials(displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{displayName}</p>
                <p className="truncate text-[10px] text-slate-400">
                  {session?.email} · <span className="capitalize text-blue-300">{session?.role}</span>
                </p>
              </div>
              <button type="button" onClick={() => void signOut()} title="Sign out" aria-label="Sign out"
                className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white/75 px-4 backdrop-blur-xl dark:border-white/[0.06] dark:bg-navy-950/70 sm:px-6 lg:px-8">
          {isAdmin ? (
            <button type="button" className="-ml-1 rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
              onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          ) : (
            <div className="flex items-center gap-2.5 sm:hidden">
              <img src={logo} alt="SafeRoute AI logo" className="h-9 w-9 rounded-xl shadow-md" />
              <span className="font-display text-sm font-extrabold tracking-tight">SafeRoute AI</span>
            </div>
          )}

          <div className="hidden min-w-0 sm:block">
            <h1 className="font-display truncate text-[17px] font-extrabold tracking-tight text-navy-900 dark:text-white">{title}</h1>
            <p className="hidden truncate text-[11px] text-slate-500 dark:text-slate-400 md:block">{subtitle}</p>
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              Live
            </span>
            <button type="button" onClick={() => void manualRefresh()} title="Refresh live data" aria-label="Refresh live data"
              className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white">
              <RefreshCw size={17} className={cx(spin && 'animate-spin')} />
            </button>
            {isAdmin && (
              <button type="button" onClick={() => setPage('notifications')}
                aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
                className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white">
                <Bell size={17} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-navy-950">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>
            )}
            <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white">
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {!isAdmin && (
              <button type="button" onClick={() => void signOut()} aria-label="Sign out" title="Sign out"
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white">
                <LogOut size={17} />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1560px] flex-1 p-4 sm:p-6 lg:p-8">
          <div key={`${session?.role}-${page}`} className="animate-rise">{children}</div>
        </main>
      </div>
    </div>
  );
}
