import { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, EmptyState, Input, Select, dateTime } from '../components/ui';

const kindTone = { info: 'blue', pickup: 'green', dropoff: 'blue', incident: 'amber', sos: 'red', anomaly: 'red' } as const;

export default function Notifications() {
  const { data, sendAnnouncement, markNotificationRead } = useApp();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const shown = data.notifications;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || message.trim().length < 3) return setError('Enter a title and message (min 3 characters).');
    if (!target) return setError('Choose a recipient.');
    await sendAnnouncement(title.trim(), message.trim(), target);
    setTitle(''); setMessage(''); setError(null);
  };

  return (
    <div className="grid lg:grid-cols-3 gap-5">
      <Card title="Send notification" subtitle="Stored in Supabase and synchronized in real time" className="lg:col-span-1">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1.5">Recipient</label>
            <Select className="w-full" value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">Choose a recipient...</option>
              {data.profiles.filter(p => p.role !== 'admin').map(p => <option key={p.id} value={p.id}>{p.full_name} ({p.role})</option>)}
            </Select>
          </div>
          <div><label className="block text-xs font-medium mb-1.5">Title</label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Schedule update" /></div>
          <div><label className="block text-xs font-medium mb-1.5">Message</label><textarea rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="Bus will arrive 5 minutes late today." className="w-full rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40" /></div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <Button className="w-full" disabled={!title.trim() || !message.trim()}><Send size={15} /> Send</Button>
        </form>
      </Card>

      <Card title="Notification Feed" subtitle={`${shown.length} messages`} className="lg:col-span-2">
        {!shown.length ? <EmptyState title="No notifications" description="Pickup/drop confirmations, SOS alerts and announcements will appear here." /> :
          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {shown.map(n => (
              <div key={n.id} className={n.read_at ? 'rounded-xl border border-slate-200/60 dark:border-navy-800 p-3.5' : 'rounded-xl border border-brand-200 dark:border-brand-700/50 bg-brand-50/40 dark:bg-brand-500/5 p-3.5'}>
                <div className="flex items-start gap-3">
                  <span className="p-2 rounded-lg bg-white dark:bg-navy-800 text-brand-600 dark:text-blue-300 shadow-sm"><Bell size={15} /></span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm">{n.title}</p>
                      <Badge tone={kindTone[n.kind]}>{n.kind}</Badge>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                    <p className="text-[10px] text-slate-400 mt-1.5">{dateTime(n.created_at)}</p>
                  </div>
                  {!n.read_at && <Button size="sm" variant="ghost" onClick={() => void markNotificationRead(n.id)}>Mark read</Button>}
                </div>
              </div>
            ))}
          </div>}
      </Card>
    </div>
  );
}
