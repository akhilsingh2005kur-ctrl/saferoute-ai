import { useMemo, useState } from 'react';
import { AlertTriangle, Check, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  AppBanner, Badge, Button, Card, EmptyState, PriorityBadge, Segmented, Select, StatCard,
  cx, dateTime, initials,
} from '../components/ui';
import { routeOfTrip } from '../lib/selectors';
import type { Incident, Priority } from '../types';

type Filter = 'all' | 'open' | 'reviewed';

const PRIORITY_ACCENT: Record<Priority, string> = {
  high: 'before:bg-rose-500',
  medium: 'before:bg-amber-500',
  low: 'before:bg-slate-300 dark:before:bg-slate-600',
};

export default function Incidents() {
  const { data, reviewIncident } = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [pendingId, setPendingId] = useState<string | null>(null);

  const counts = useMemo(() => ({
    all: data.incidents.length,
    open: data.incidents.filter(i => !i.reviewed).length,
    reviewed: data.incidents.filter(i => i.reviewed).length,
  }), [data.incidents]);

  const shown = useMemo(
    () => data.incidents.filter(i => filter === 'all' || (filter === 'open' ? !i.reviewed : i.reviewed)),
    [data.incidents, filter],
  );

  const highOpen = data.incidents.filter(i => !i.reviewed && i.priority === 'high').length;
  const llmCount = data.incidents.filter(i => i.ai_source === 'llm').length;

  const handleReview = async (incident: Incident, priority: Priority, reviewed: boolean) => {
    setPendingId(incident.id);
    await reviewIncident(incident.id, priority, reviewed);
    setPendingId(null);
  };

  const describeTrip = (tripId: string | null) => {
    if (!tripId) return 'Not linked to a trip';
    const trip = data.trips.find(t => t.id === tripId);
    if (!trip) return 'Trip unavailable in your scope';
    return `${routeOfTrip(data, trip)?.name ?? 'Route'} trip`;
  };

  return (
    <div className="space-y-5">
      <AppBanner
        eyebrow="Safety intelligence"
        title="Every incident triaged. Every review logged."
        description="Reports from drivers and parents are classified by the SafeRoute Edge Function — Google Gemini when configured, with a transparent rule-based fallback. Administrators confirm or override the suggested priority."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Open incidents" value={counts.open} hint={counts.open ? 'Waiting for administrator review' : 'All reports reviewed'} icon={<ShieldAlert size={19} />} tone={counts.open ? 'red' : 'green'} />
        <StatCard label="High priority open" value={highOpen} hint={highOpen ? 'Review these first' : 'No urgent open reports'} icon={<AlertTriangle size={19} />} tone={highOpen ? 'amber' : 'blue'} />
        <StatCard label="LLM classified" value={`${llmCount} / ${counts.all}`} hint={counts.all ? 'Remaining reports used rule-based triage' : 'No reports yet'} icon={<Sparkles size={19} />} tone="violet" />
      </div>

      <Card
        title="Incident Register"
        subtitle={`${counts.all} report${counts.all === 1 ? '' : 's'} in your scope`}
        actions={<Badge tone="amber"><Sparkles size={12} /> AI-assisted triage</Badge>}
      >
        <div className="mb-5">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'open', label: 'Needs review', count: counts.open },
              { value: 'reviewed', label: 'Reviewed', count: counts.reviewed },
            ]}
          />
        </div>

        {!shown.length ? (
          <EmptyState
            icon={<Sparkles size={20} />}
            title={filter === 'open' ? 'No incidents waiting for review' : filter === 'reviewed' ? 'Nothing reviewed yet' : 'No incidents reported'}
            description={filter === 'open'
              ? 'Every report in your scope has been reviewed. New reports appear here automatically.'
              : 'When drivers or parents report an incident, it appears here with an AI-suggested category, priority and summary.'}
          />
        ) : (
          <div className="space-y-3">
            {shown.map(i => {
              const reporter = data.profiles.find(p => p.id === i.reported_by);
              const busy = pendingId === i.id;
              return (
                <article key={i.id} className={cx(
                  'relative overflow-hidden rounded-2xl border border-slate-200/80 p-4 pl-5 transition dark:border-white/[0.07]',
                  'before:absolute before:inset-y-0 before:left-0 before:w-1.5',
                  PRIORITY_ACCENT[i.priority],
                  !i.reviewed && i.priority === 'high' && 'bg-rose-50/30 dark:bg-rose-500/[0.04]',
                )}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-extrabold tracking-tight text-navy-900 dark:text-white">{i.category}</span>
                      <PriorityBadge p={i.priority} />
                      {i.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber" dot>Needs review</Badge>}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{dateTime(i.created_at)}</span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-navy-900 dark:text-slate-100">{i.summary ?? i.description}</p>
                  {i.summary && i.summary !== i.description && (
                    <p className="mt-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500 dark:bg-white/[0.03] dark:text-slate-400">
                      Original report: “{i.description}”
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-200 text-[9px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-200">{initials(reporter?.full_name)}</span>
                      Reported by <strong className="font-semibold text-slate-600 dark:text-slate-300">{reporter?.full_name ?? 'Unknown reporter'}</strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span>{describeTrip(i.trip_id)}</span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5 dark:border-white/[0.06]">
                    <Badge tone={i.ai_source === 'llm' ? 'violet' : 'slate'}>
                      <Sparkles size={11} /> {i.ai_source === 'llm' ? 'LLM classified' : 'Rule-based fallback'}
                    </Badge>
                    <label className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Priority
                      <Select
                        className="h-8 rounded-lg py-0 pl-2.5 pr-7 text-xs"
                        value={i.priority}
                        disabled={busy}
                        aria-label={`Override priority for ${i.category} incident`}
                        onChange={e => void handleReview(i, e.target.value as Priority, i.reviewed)}
                      >
                        {(['low', 'medium', 'high'] as const).map(p => <option key={p} value={p}>{p}</option>)}
                      </Select>
                    </label>
                    <div className="ml-auto flex items-center gap-2">
                      {i.reviewed ? (
                        <>
                          <span className="hidden items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 sm:inline-flex"><Check size={13} /> Confirmed</span>
                          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleReview(i, i.priority, false)}>
                            <RotateCcw size={12} /> {busy ? 'Working…' : 'Reopen'}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" disabled={busy} onClick={() => void handleReview(i, i.priority, true)}>
                          <Check size={14} /> {busy ? 'Saving…' : 'Confirm & review'}
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
