import { useState } from 'react';
import {
  Bell, BookOpen, Check, Copy, Database, ExternalLink, Github, Globe2, KeyRound, Map, Moon,
  Radio, ShieldCheck, Sparkles, Sun,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { config } from '../config';
import { useApp } from '../store/AppContext';
import { Badge, Card, cx } from '../components/ui';
import type { BadgeTone } from '../components/ui';

type StatusRow = { name: string; icon: ReactNode; label: string; tone: BadgeTone; note: string };

export default function Settings() {
  const { dark, setDark, data, session } = useApp();
  const [copied, setCopied] = useState(false);
  const envBlock = 'VITE_SUPABASE_URL=https://your-project.supabase.co\nVITE_SUPABASE_ANON_KEY=your-anon-key\nVITE_GOOGLE_MAPS_API_KEY=your-browser-key';

  const incidentCount = data.incidents.length;
  const hasLlmReport = data.incidents.some(i => i.ai_source === 'llm');
  const aiRow: StatusRow = !config.isLive
    ? { name: 'AI Incident Intelligence', icon: <Sparkles size={16} />, label: 'Not configured', tone: 'amber', note: 'Connect Supabase to enable server-side incident triage.' }
    : hasLlmReport
      ? { name: 'AI Incident Intelligence', icon: <Sparkles size={16} />, label: 'Gemini LLM active', tone: 'green', note: 'At least one visible report was classified by the LLM Edge Function (classify-incident).' }
      : incidentCount > 0
        ? { name: 'AI Incident Intelligence', icon: <Sparkles size={16} />, label: 'Rule-based fallback in use', tone: 'amber', note: 'Visible reports were classified by rules. To use Gemini, set GEMINI_API_KEY as an Edge Function secret and redeploy classify-incident.' }
        : { name: 'AI Incident Intelligence', icon: <Sparkles size={16} />, label: 'Edge Function ready · no reports yet', tone: 'blue', note: 'The first incident report will show here whether it was classified by Gemini (LLM) or the rule-based fallback.' };

  const rows: StatusRow[] = [
    {
      name: 'Supabase Auth & Database',
      icon: <Database size={16} />,
      label: config.isLive ? 'Connected · live' : 'Not configured',
      tone: config.isLive ? 'green' : 'amber',
      note: config.isLive
        ? `Signed in as ${session?.email ?? '—'} (${session?.role ?? '—'}). All reads and writes go through Postgres with row-level security.`
        : 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then rebuild the app.',
    },
    {
      name: 'Supabase Realtime',
      icon: <Radio size={16} />,
      label: config.isLive ? 'Subscribed · live' : 'Not configured',
      tone: config.isLive ? 'green' : 'amber',
      note: 'Postgres change events stream fleet, trip, location, incident and notification updates to open dashboards, with a visible-tab refresh fallback every minute.',
    },
    {
      name: 'Maps',
      icon: <Map size={16} />,
      label: config.googleMapsKey ? 'Google Maps configured' : 'OpenStreetMap · Leaflet',
      tone: config.googleMapsKey ? 'green' : 'blue',
      note: config.googleMapsKey
        ? 'Google Maps JavaScript API is used for live tracking maps; it falls back to OpenStreetMap if the script fails to load.'
        : 'No Google Maps browser key is set, so maps use free OpenStreetMap tiles with Leaflet. No key is required.',
    },
    aiRow,
    {
      name: 'Push notifications',
      icon: <Bell size={16} />,
      label: config.isLive ? 'Webhook + Edge Function live' : 'Not configured',
      tone: config.isLive ? 'blue' : 'amber',
      note: config.isLive
        ? 'New notification rows trigger send-push-notification through a database webhook. This web app has no device-token registration; parents get in-tab browser alerts while the page is open.'
        : 'Requires the Supabase project, database webhook secret and deployed send-push-notification function.',
    },
  ];

  const copyEnv = () => {
    const clipboard = navigator.clipboard;
    if (!clipboard) return;
    void clipboard.writeText(envBlock).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => { /* clipboard blocked */ });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Integration Status" subtitle="An honest, live view of what this deployment is using" className="lg:col-span-2">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {rows.map(row => (
            <div key={row.name} className="flex items-start gap-3 rounded-2xl border border-slate-200/80 p-3.5 dark:border-white/[0.07]">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">{row.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-navy-900 dark:text-white">{row.name}</p>
                  <Badge tone={row.tone} dot>{row.label}</Badge>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{row.note}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Appearance" subtitle="Theme preference is saved in your browser">
        <div className="grid grid-cols-2 gap-3">
          {[
            { value: false, label: 'Light mode', hint: 'Bright & crisp', icon: <Sun size={18} /> },
            { value: true, label: 'Dark mode', hint: 'Low-light friendly', icon: <Moon size={18} /> },
          ].map(o => {
            const active = dark === o.value;
            return (
              <button key={o.label} type="button" onClick={() => setDark(o.value)} aria-pressed={active}
                className={cx(
                  'relative flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition',
                  active
                    ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/15 dark:border-blue-400/60 dark:bg-brand-500/10'
                    : 'border-slate-200 hover:border-slate-300 dark:border-white/[0.08] dark:hover:border-white/20',
                )}>
                <span className={cx('grid h-9 w-9 place-items-center rounded-xl', active ? 'bg-gradient-to-br from-brand-500 to-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-300')}>{o.icon}</span>
                <span className="mt-1 text-sm font-bold text-navy-900 dark:text-white">{o.label}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{o.hint}</span>
                {active && <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white"><Check size={12} /></span>}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          The theme is applied before first paint using your saved preference and is also respected by charts and maps.
        </p>
      </Card>

      <Card title="Security Model" subtitle="Role-based access control enforced in PostgreSQL">
        <ul className="space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {[
            'New sign-ups always start with the parent role; administrator or driver roles are elevated server-side.',
            'Client-supplied roles are ignored — policies check SECURITY DEFINER helpers against auth.uid().',
            'Parents can only read their own children, their trips, live locations and notifications.',
            'Only the assigned driver can send GPS pings and pickup / drop-off check-ins for their trip.',
            'Administrators review incidents, manage fleet records and configure route thresholds.',
          ].map(line => (
            <li key={line} className="flex items-start gap-2">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-500" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Active session: <strong className="font-semibold">{session?.role ?? '—'}</strong> · {session?.email ?? '—'} · {data.profiles.length} profile{data.profiles.length === 1 ? '' : 's'} visible under RLS
        </div>
      </Card>

      <Card title="Connect Supabase" subtitle="Environment variables for local development or another deployment" className="lg:col-span-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 text-white shadow-md"><KeyRound size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              The live deployment injects these values during the GitHub Actions build. For local development, create
              <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">frontend/.env</code>
              with the template below and restart Vite. Only ever use the public anon / publishable key in the browser — never the service role key.
            </p>
            <div className="relative mt-3">
              <pre className="overflow-x-auto rounded-2xl bg-navy-950 p-4 pr-12 font-mono text-[11px] leading-relaxed text-slate-200 shadow-inner ring-1 ring-inset ring-white/10 scrollbar-thin">{envBlock}</pre>
              <button type="button" onClick={copyEnv} aria-label="Copy environment template"
                className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/20">
                {copied ? <Check size={13} className="text-emerald-300" /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={config.isLive ? 'green' : 'amber'} dot>{config.isLive ? 'Supabase configured in this build' : 'Supabase not configured'}</Badge>
              <Badge tone={config.googleMapsKey ? 'green' : 'slate'} dot>{config.googleMapsKey ? 'Google Maps key present' : 'Using OpenStreetMap'}</Badge>
              <Badge tone="violet">GitHub Pages base: {config.baseUrl}</Badge>
            </div>
          </div>
        </div>
      </Card>

      <Card title="About this build" subtitle="Open source · deployed on GitHub Pages" className="lg:col-span-2">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              SafeRoute AI is a school transportation safety dashboard: live GPS tracking with route-relative ETA estimates,
              automatic route-deviation incidents, AI-assisted incident triage and role-scoped access for administrators,
              drivers and parents. This web app uses Supabase Auth, PostgreSQL with row-level security, Realtime and Edge Functions;
              the mobile apps in the same repository share the identical Supabase project.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {['React + Vite', 'TypeScript', 'Tailwind CSS', 'Supabase', 'PostgreSQL RLS', 'Edge Functions', 'Leaflet / OSM', 'Recharts'].map(tech => (
                <Badge key={tech} tone="slate">{tech}</Badge>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-col">
            <a href="https://akhilsingh2005kur-ctrl.github.io/saferoute-ai/" target="_blank" rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgba(37,99,235,.85)] transition hover:from-brand-500 hover:to-indigo-500">
              <Globe2 size={15} /> Open live app <ExternalLink size={14} />
            </a>
            <a href="https://github.com/akhilsingh2005kur-ctrl/saferoute-ai" target="_blank" rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08]">
              <Github size={15} /> Source on GitHub <ExternalLink size={14} />
            </a>
            <a href="https://github.com/akhilsingh2005kur-ctrl/saferoute-ai#readme" target="_blank" rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:bg-white/[0.08]">
              <BookOpen size={15} /> Setup guide <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </Card>
    </div>
  );
}
