import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, EmptyState, PriorityBadge, Select, dateTime } from '../components/ui';
import type { Priority } from '../types';

export default function Incidents() {
  const { data, reviewIncident } = useApp();
  const [filter, setFilter] = useState<'all' | 'open' | 'reviewed'>('all');
  const shown = data.incidents.filter(i => filter === 'all' || (filter === 'open' ? !i.reviewed : i.reviewed));

  return (
    <Card title="Incident Management" subtitle="AI-classified reports with administrator review"
      actions={<Badge tone="amber"><Sparkles size={12} /> AI suggestions</Badge>}>
      <div className="flex gap-2 mb-5">
        {(['all', 'open', 'reviewed'] as const).map(f => (
          <Button key={f} size="sm" variant={filter === f ? 'primary' : 'secondary'} onClick={() => setFilter(f)} className="capitalize">{f}</Button>
        ))}
      </div>
      {!shown.length ? <EmptyState title="No incidents" description="Incidents reported by drivers or parents appear here with AI-suggested category, priority and summary." /> :
        <div className="space-y-3">
          {shown.map(i => (
            <article key={i.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sm">{i.category}</span>
                <PriorityBadge p={i.priority} />
                {i.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Needs review</Badge>}
                <span className="ml-auto text-xs text-slate-500">{dateTime(i.created_at)}</span>
              </div>
              <p className="mt-2 text-sm text-navy-900 dark:text-slate-100">{i.summary ?? i.description}</p>
              <p className="mt-1 text-xs text-slate-500">Reported by {data.profiles.find(p => p.id === i.reported_by)?.full_name ?? 'Unknown'}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 dark:border-navy-800 pt-3">
                <span className="text-xs text-slate-500 flex items-center gap-1"><Sparkles size={13} /> AI suggestion: <strong>{i.ai_source === 'llm' ? 'LLM' : 'Rule-based'}</strong></span>
                <label className="text-xs text-slate-500 flex items-center gap-2">Override priority
                  <Select value={i.priority} onChange={e => void reviewIncident(i.id, e.target.value as Priority, i.reviewed)}>
                    {(['low', 'medium', 'high'] as const).map(p => <option key={p} value={p}>{p}</option>)}
                  </Select>
                </label>
                <Button size="sm" variant={i.reviewed ? 'secondary' : 'primary'} disabled={i.reviewed}
                  onClick={() => void reviewIncident(i.id, i.priority, true)}><Check size={14} /> {i.reviewed ? 'Reviewed' : 'Confirm & review'}</Button>
              </div>
            </article>
          ))}
        </div>}
    </Card>
  );
}
