import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity, Bell, Bus, CalendarCheck, FileBarChart2,
  Map, Menu, Moon, Route, Settings, ShieldAlert, Sun,
  UserCog, LogOut, X, GraduationCap,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, cx } from './ui';

export type PageId =
  | 'overview' | 'fleet' | 'routes' | 'trips' | 'incidents' | 'notifications'
  | 'reports' | 'buses' | 'drivers' | 'students' | 'settings';

export const NAV: { group: string; items: { id: PageId; label: string; icon: ReactNode }[] }[] = [
  {
    group: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: <Activity size={17} /> },
      { id: 'fleet', label: 'Live Fleet', icon: <Map size={17} /> },
      { id: 'routes', label: 'Routes', icon: <Route size={17} /> },
      { id: 'trips', label: 'Trips', icon: <CalendarCheck size={17} /> },
      { id: 'incidents', label: 'Incidents', icon: <ShieldAlert size={17} /> },
      { id: 'notifications', label: 'Notifications', icon: <Bell size={17} /> },
    ],
  },
  {
    group: 'Management',
    items: [
      { id: 'buses', label: 'Buses', icon: <Bus size={17} /> },
      { id: 'drivers', label: 'Drivers', icon: <UserCog size={17} /> },
      { id: 'students', label: 'Students', icon: <GraduationCap size={17} /> },
      { id: 'reports', label: 'Reports & Analytics', icon: <FileBarChart2 size={17} /> },
      { id: 'settings', label: 'Settings', icon: <Settings size={17} /> },
    ],
  },
];

export default function Layout({ page, setPage, children }: {
  page: PageId; setPage: (p: PageId) => void;
  children: ReactNode;
}) {
  const { session, data, dark, setDark, signOut } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = session?.role === 'admin';
  const unread = data.notifications.filter(n => !n.read_at).length;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 text-navy-900 dark:text-slate-100 flex">
      {isAdmin && menuOpen && <div className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden" onClick={() => setMenuOpen(false)} />}
      {isAdmin && <aside className={cx(
        'fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-navy-950 text-slate-200 flex flex-col border-r border-navy-800 transition-transform lg:translate-x-0',
        menuOpen ? 'translate-x-0' : '-translate-x-full',
      )}>
        <div className="flex items-center gap-3 px-5 h-16 border-b border-navy-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-sky-400 grid place-items-center font-bold text-white shadow-lg">S</div>
          <div className="leading-tight">
            <p className="font-bold text-white tracking-tight">SafeRoute AI</p>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest">School Transit Safety</p>
          </div>
          <button className="ml-auto lg:hidden p-1 text-slate-400" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {isAdmin && NAV.map(group => (
            <div key={group.group}>
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{group.group}</p>
              <div className="space-y-0.5">
                {group.items.map(item => (
                  <button key={item.id} onClick={() => { setPage(item.id); setMenuOpen(false); }}
                    aria-current={page === item.id ? 'page' : undefined}
                    className={cx('w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition text-left',
                      page === item.id
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-navy-800 hover:text-white')}>
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {item.id === 'incidents' && data.incidents.filter(i => !i.reviewed).length > 0 &&
                      <span className="text-[10px] bg-rose-500 text-white rounded-full px-1.5 py-0.5">
                        {data.incidents.filter(i => !i.reviewed).length}
                      </span>}
                  </button>
                ))}
              </div>
            </div>
          ))}

        </nav>

        <div className="p-4 border-t border-navy-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-brand-600/30 grid place-items-center text-xs font-bold text-blue-200">
              {session?.email.slice(0, 1).toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{session?.email ?? 'Guest'}</p>
              <p className="text-[10px] text-slate-400 capitalize">{session?.role ?? '—'} · Live Supabase</p>
            </div>
            <button onClick={() => void signOut()} title="Sign out" className="p-1.5 rounded-lg text-slate-400 hover:bg-navy-800 hover:text-white"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-navy-900/90 backdrop-blur border-b border-slate-200 dark:border-navy-800 flex items-center gap-3 px-4 lg:px-8">
          {isAdmin && <button className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>}
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-base font-semibold tracking-tight truncate">
              {session?.role === 'admin'
                ? NAV.flatMap(g => g.items).find(i => i.id === page)?.label
                : session?.role === 'parent' ? 'Parent Safety' : 'Driver Operations'}
            </h1>
            <Badge tone="green">LIVE</Badge>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {isAdmin && <button onClick={() => setPage('notifications')} className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-navy-800" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />}
            </button>}
            <button onClick={() => setDark(!dark)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-navy-800" aria-label="Toggle theme">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {!isAdmin && <button onClick={() => void signOut()} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-navy-800" aria-label="Sign out"><LogOut size={17} /></button>}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
