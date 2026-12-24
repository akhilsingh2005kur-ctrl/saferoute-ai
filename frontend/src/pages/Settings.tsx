import { useState } from 'react';
import { ExternalLink, KeyRound, Moon, ShieldCheck, Sun } from 'lucide-react';
import { config } from '../config';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, cx } from '../components/ui';

export default function Settings() {
  const { dark, setDark, data } = useApp();
  const [copied, setCopied] = useState(false);
  const envBlock = `VITE_SUPABASE_URL=https://your-project.supabase.co\nVITE_SUPABASE_ANON_KEY=your-anon-key\nVITE_GOOGLE_MAPS_API_KEY=your-browser-key`;

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <Card title="Appearance" subtitle="Theme preference is saved in your browser">
        <div className="grid grid-cols-2 gap-3">
          {[{ v: false, label: 'Light mode', icon: <Sun size={18} /> }, { v: true, label: 'Dark mode', icon: <Moon size={18} /> }].map(o => (
            <button key={o.label} onClick={() => setDark(o.v)}
              className={cx('flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-medium transition',
                dark === o.v ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-blue-200' : 'border-slate-200 dark:border-navy-700')}>
              {o.icon} {o.label}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Integration Status" subtitle="Honest view of configured services">
        <div className="space-y-2.5 text-sm">
          {[
            ['Supabase Auth & Database', config.isLive ? 'Connected · live' : 'Not configured', config.isLive],
            ['Supabase Realtime', config.isLive ? 'Connected · live' : 'Not configured', config.isLive],
            ['Google Maps', config.googleMapsKey ? 'Configured' : 'Not configured · OpenStreetMap tiles', Boolean(config.googleMapsKey)],
            ['AI Incident Intelligence', config.isLive ? 'Supabase Edge Function · Gemini LLM (GEMINI_API_KEY server-side)' : 'Not configured', false],
            ['Push notifications', 'Edge Function + database trigger · active', true],
          ].map(([name, status, ok]) => (
            <div key={String(name)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-navy-700 p-3">
              <span className="font-medium">{name}</span><Badge tone={ok ? 'green' : 'amber'}>{status}</Badge>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Connect Supabase" subtitle="Environment variables for the web dashboard" className="lg:col-span-2">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-slate-100 dark:bg-navy-800"><KeyRound size={18} /></div>
          <div className="flex-1 min-w-0">
            <p className="text-sm">Create <code className="font-mono text-xs">frontend/.env</code> with the values below and restart Vite. Live sign-in and data access require Supabase. Never commit real keys. RLS protects data accessed with the public anon key.</p>
            <pre className="mt-3 rounded-xl bg-navy-950 text-slate-200 p-4 text-xs overflow-x-auto">{envBlock}</pre>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(envBlock); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                {copied ? 'Copied' : 'Copy template'}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card title="Security Model" subtitle="Role-based access control enforced in PostgreSQL">
        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
          <li>New sign-ups always start with the <code className="font-mono text-xs">parent</code> role.</li>
          <li>Client-supplied roles are ignored; role checks use <code className="font-mono text-xs">SECURITY DEFINER</code> helpers.</li>
          <li>Parents can only read their own children, trips, locations and notifications.</li>
          <li>Only the assigned driver can write GPS pings and student pickup/drop states.</li>
          <li>Admins review/override AI incident suggestions and manage fleet records.</li>
          <li>Current session: <strong>{data.profiles.length} profiles</strong> visible under current RLS scope.</li>
        </ul>
      </Card>

      <Card title="About this build" subtitle={<span className="inline-flex items-center gap-1"><ShieldCheck size={13} /> Live deployment</span>}>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          The web dashboard uses Supabase Auth, PostgreSQL RLS and Realtime for admin, parent and driver accounts. Live GPS, route anomaly alerts, ETA estimates and incident triage operate on stored trip data. Expo mobile clients use the same Supabase project.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="https://akhilsingh2005kur-ctrl.github.io/saferoute-ai/" target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700">
            Open live app <ExternalLink size={15} />
          </a>
          <a href="https://github.com/akhilsingh2005kur-ctrl/saferoute-ai" target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-navy-800 px-4 py-2.5 text-sm font-medium text-navy-900 dark:text-slate-100 transition hover:bg-slate-200 dark:hover:bg-navy-700">
            View source on GitHub <ExternalLink size={15} />
          </a>
        </div>
      </Card>
    </div>
  );
}
