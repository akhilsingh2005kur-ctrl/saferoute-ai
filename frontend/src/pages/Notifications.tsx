import { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Bell, Check, CheckCheck, CheckCircle2, Send, ShieldAlert, UserCheck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useApp } from '../store/AppContext';
import {
  AppBanner, Badge, Button, Card, EmptyState, Field, Input, Segmented, Select, Textarea,
  cx, dateTime,
} from '../components/ui';
import type { AppNotification } from '../types';

const KIND_META: Record<AppNotification['kind'], { label: string; tone: 'blue' | 'green' | 'amber' | 'red' | 'slate'; icon: ReactNode }> = {
  info: { label: 'Info', tone: 'blue', icon: <Bell size={14} /> },
  pickup: { label: 'Pickup', tone: 'green', icon: <UserCheck size={14} /> },
  dropoff: { label: 'Drop-off', tone: 'green', icon: <CheckCircle2 size={14} /> },
  incident: { label: 'Incident', tone: 'amber', icon: <AlertTriangle size={14} /> },
  sos: { label: 'SOS', tone: 'red', icon: <ShieldAlert size={14} /> },
  anomaly: { label: 'Anomaly', tone: 'red', icon: <Activity size={14} /> },
};

const KINDS = Object.keys(KIND_META) as AppNotification['kind'][];

export default function Notifications() {
  const { data, session, sendAnnouncement, markNotificationRead, markAllNotificationsRead } = useApp();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<AppNotification['kind']>('info');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const recipients = useMemo(() => data.profiles.filter(p => p.role !== 'admin' && p.id !== session?.userId), [data.profiles, session?.userId]);
  const unreadCount = data.notifications.filter(n => !n.read_at).length;
  const shown = data.notifications.filter(n => filter === 'all' || !n.read_at);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return setError('Choose a recipient.');
    if (title.trim().length < 3) return setError('Enter a title with at least 3 characters.');
    if (message.trim().length < 3) return setError('Enter a message with at least 3 characters.');
    setError(null);
    setSending(true);
    const ok = await sendAnnouncement(title.trim(), message.trim(), target, kind);
    setSending(false);
    if (ok) {
      setTitle(''); setMessage(''); setKind('info');
    }
  };

  const markOne = async (id: string) => {
    setBusyId(id);
    await markNotificationRead(id);
    setBusyId(null);
  };

  const markAll = async () => {
    setMarkingAll(true);
    await markAllNotificationsRead();
    setMarkingAll(false);
  };

  return (
    <div className="space-y-5">
      <AppBanner
        eyebrow="Notifications"
        title="Reach parents and drivers in real time."
        description="Announcements are stored in Supabase and appear instantly in the recipient's feed. Pickup, drop-off, SOS and route-anomaly alerts are created automatically by database triggers."
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Send Notification" subtitle="Delivered live to the recipient's feed" className="lg:col-span-1">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Recipient" hint={!recipients.length ? 'No parent or driver accounts exist yet.' : undefined}>
              <Select value={target} onChange={e => setTarget(e.target.value)}>
                <option value="">Choose a recipient…</option>
                {recipients.map(p => (
                  <option key={p.id} value={p.id}>{p.full_name} · {p.role === 'driver' ? 'Driver' : 'Parent'}</option>
                ))}
              </Select>
            </Field>
            <Field label="Title">
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Schedule update" maxLength={100} />
            </Field>
            <Field label="Message">
              <Textarea rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="Bus will arrive 5 minutes late today." maxLength={600} />
            </Field>
            <Field label="Category" hint="Controls the badge and tone shown in the feed.">
              <Select value={kind} onChange={e => setKind(e.target.value as AppNotification['kind'])}>
                {KINDS.map(k => <option key={k} value={k}>{KIND_META[k].label}</option>)}
              </Select>
            </Field>
            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={sending || !title.trim() || !message.trim() || !target}>
              <Send size={15} /> {sending ? 'Sending…' : 'Send notification'}
            </Button>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              A database webhook triggers the push Edge Function for every new notification. Delivery to a phone requires that device to have registered a push token.
            </p>
          </form>
        </Card>

        <Card
          title="Notification Feed"
          subtitle={`${unreadCount} unread · ${data.notifications.length} total`}
          className="lg:col-span-2"
          actions={
            <Button size="sm" variant="secondary" disabled={!unreadCount || markingAll} onClick={() => void markAll()}>
              <CheckCheck size={14} /> {markingAll ? 'Marking…' : 'Mark all read'}
            </Button>
          }
        >
          <div className="mb-4">
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: data.notifications.length },
                { value: 'unread', label: 'Unread', count: unreadCount },
              ]}
            />
          </div>

          {!shown.length ? (
            <EmptyState
              icon={<Bell size={20} />}
              title={filter === 'unread' && data.notifications.length ? 'You are all caught up' : 'No notifications yet'}
              description={filter === 'unread' && data.notifications.length
                ? 'Every notification in your feed has been read.'
                : 'Pickup and drop-off confirmations, SOS alerts and announcements will appear here.'}
            />
          ) : (
            <div className="max-h-[620px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
              {shown.map(n => {
                const meta = KIND_META[n.kind] ?? KIND_META.info;
                const unread = !n.read_at;
                const busy = busyId === n.id;
                return (
                  <div key={n.id} className={cx(
                    'flex items-start gap-3 rounded-2xl border p-3.5 transition',
                    unread
                      ? 'border-brand-200 bg-brand-50/40 dark:border-brand-500/25 dark:bg-brand-500/[0.06]'
                      : 'border-slate-200/70 dark:border-white/[0.06]',
                  )}>
                    <span className={cx(
                      'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl',
                      unread
                        ? 'bg-white text-brand-600 shadow-sm dark:bg-navy-800 dark:text-blue-300'
                        : 'bg-slate-100 text-slate-400 dark:bg-white/[0.05] dark:text-slate-400',
                    )}>{meta.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className={cx('text-sm font-semibold', unread ? 'text-navy-900 dark:text-white' : 'text-slate-600 dark:text-slate-300')}>{n.title}</p>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {unread && <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-label="Unread" />}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{n.message}</p>
                      <p className="mt-1.5 text-[10px] text-slate-400">{dateTime(n.created_at)}</p>
                    </div>
                    {unread ? (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void markOne(n.id)} className="shrink-0">
                        <Check size={13} /> {busy ? '…' : 'Mark read'}
                      </Button>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1 pt-1 text-[10px] font-semibold text-slate-400"><Check size={12} /> Read</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
