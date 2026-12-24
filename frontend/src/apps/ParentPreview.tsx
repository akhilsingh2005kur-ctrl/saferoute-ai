import { useEffect, useMemo, useState } from 'react';
import {
  Bell, BellRing, Bus, CheckCircle2, Clock, MapPin, Route as RouteIcon, ShieldAlert, UserRound,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import {
  AppBanner, Badge, Button, Card, ConfirmDialog, EmptyState, Select, StudentBadge,
  cx, dateTime, relativeTime,
} from '../components/ui';
import { busOfTrip, driverOfTrip, durationMinutes, routeOfTrip, stopById } from '../lib/selectors';
import type { AppNotification, StudentStatus } from '../types';

const STATUS_TEXT: Record<StudentStatus, string> = {
  waiting: 'Waiting for pickup',
  on_board: 'Boarded the bus',
  dropped: 'Dropped off safely',
  absent: 'Marked absent by driver',
};

const NOTICE_TONES: Record<AppNotification['kind'], 'blue' | 'green' | 'amber' | 'red' | 'slate'> = {
  info: 'blue', pickup: 'green', dropoff: 'green', incident: 'amber', sos: 'red', anomaly: 'red',
};

type TimelineEvent = {
  key: string;
  at: string;
  title: string;
  detail?: string;
  dot: string;
};

export default function ParentPreview() {
  const {
    data, session, activeTrip, currentPosition, currentDeviation, etaMinutes, lastPingAt,
    reportIncident, markNotificationRead, markAllNotificationsRead,
  } = useApp();
  const children = useMemo(
    () => data.students.filter(s => s.parent_id === session?.userId),
    [data.students, session?.userId],
  );
  const [childId, setChildId] = useState('');
  const [pushOn, setPushOn] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const [confirmSos, setConfirmSos] = useState(false);
  const [sendingSos, setSendingSos] = useState(false);
  const child = children.find(c => c.id === childId) ?? children[0];
  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;

  const childStop = child ? stopById(data, child.stop_id) : undefined;
  const childRoute = childStop ? data.routes.find(r => r.stops.some(s => s.id === childStop.id)) : undefined;
  const mapStops = route?.stops.length ? route.stops : childRoute?.stops ?? [];
  const status: StudentStatus | undefined = activeTrip && child
    ? data.studentStatuses.find(s => s.trip_id === activeTrip.id && s.student_id === child.id)?.status
    : undefined;
  const threshold = route?.deviation_threshold_m ?? 200;
  const anomaly = Boolean(activeTrip) && currentDeviation > threshold;
  const unread = data.notifications.filter(n => !n.read_at).length;
  const history = data.trips.filter(t => t.status === 'completed').slice(0, 6);
  const notices = data.notifications.slice(0, 6);
  const bus = activeTrip ? busOfTrip(data, activeTrip) : undefined;
  const driver = activeTrip ? driverOfTrip(data, activeTrip) : undefined;
  const firstName = child?.full_name.split(/\s+/)[0] ?? 'Your child';
  const pushSupported = typeof Notification !== 'undefined';
  const pushBlocked = pushSupported && !pushOn && Notification.permission === 'denied';

  const timeline = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [
      ...data.incidents.map(i => ({
        key: `i-${i.id}`,
        at: i.created_at,
        title: i.category,
        detail: i.summary ?? i.description,
        dot: i.priority === 'high' ? 'bg-rose-500' : i.priority === 'medium' ? 'bg-amber-500' : 'bg-slate-400',
      })),
      ...data.studentStatuses
        .filter(s => !child || s.student_id === child.id)
        .map(s => ({
          key: `s-${s.trip_id}-${s.student_id}`,
          at: s.updated_at,
          title: `${data.students.find(x => x.id === s.student_id)?.full_name ?? 'Student'} · ${STATUS_TEXT[s.status]}`,
          dot: s.status === 'dropped' ? 'bg-emerald-500' : s.status === 'on_board' ? 'bg-brand-500' : s.status === 'absent' ? 'bg-rose-500' : 'bg-slate-400',
        })),
    ];
    return events
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 8);
  }, [data.incidents, data.studentStatuses, data.students, child]);

  // Browser notification while this page stays open (honest in-tab alert).
  useEffect(() => {
    if (!activeTrip || !child || !status || !pushOn || typeof Notification === 'undefined') return;
    if (status !== 'on_board' && status !== 'dropped') return;
    const key = `sr-notified-${child.id}-${activeTrip.id}-${status}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch { /* storage disabled — still notify */ }
    try {
      new Notification(status === 'on_board' ? 'SafeRoute AI · Pickup confirmed' : 'SafeRoute AI · Drop-off confirmed', {
        body: status === 'on_board' ? `${child.full_name} boarded the bus.` : `${child.full_name} was dropped off safely.`,
      });
    } catch { /* notification blocked by browser */ }
  }, [status, activeTrip, child, pushOn]);

  const enablePush = async () => {
    if (typeof Notification === 'undefined') return;
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    const granted = permission === 'granted';
    setPushOn(granted);
    if (granted) {
      try {
        new Notification('SafeRoute AI · Browser alerts on', { body: 'Pickup and drop-off updates will alert you while this page is open.' });
      } catch { /* notification blocked */ }
    }
  };

  const sendSos = async () => {
    setSendingSos(true);
    // No trip id: parent SOS is account-level so RLS never rejects it against someone else's trip.
    const ok = await reportIncident(`SOS from parent${child ? ` of ${child.full_name}` : ''}: emergency assistance requested`, null);
    setSendingSos(false);
    if (ok) setConfirmSos(false);
  };

  const busMessage = !activeTrip
    ? 'School bus is not on a trip right now'
    : status === 'dropped'
      ? `${firstName} has been dropped off`
      : status === 'on_board'
        ? `${firstName} is on the bus`
        : `${bus?.number ?? 'The bus'} is on the way`;
  const busHint = !activeTrip
    ? `Tracking starts when the driver begins the trip${childStop ? ` to ${childStop.name}` : ''}.`
    : status === 'on_board'
      ? 'Awaiting driver drop-off confirmation.'
      : status === 'dropped'
        ? 'Drop-off was confirmed by the driver.'
        : status === 'absent'
          ? `${firstName} was marked absent by the driver.`
          : `Waiting for driver pickup confirmation at ${childStop?.name ?? 'the pickup stop'}.`;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <AppBanner
        eyebrow="Parent Safety Hub"
        title={activeTrip ? `${firstName}'s journey, live.` : `${firstName}'s journey, at a glance.`}
        description="Follow the school bus in real time, see pickup and drop-off confirmations, and reach the operations centre in an emergency."
      />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          {/* -------------------------------- My child -------------------------------- */}
          <Card title="My Child" subtitle="Live school bus tracking" actions={child?.grade ? <Badge tone="slate">{child.grade}</Badge> : undefined}>
            {!children.length ? (
              <EmptyState
                icon={<UserRound size={20} />}
                title="No linked children"
                description="Ask your school administrator to link your child to your parent account. Once linked, their bus and pickup stop appear here."
              />
            ) : (
              <>
                {children.length > 1 && (
                  <Select className="mb-4 w-full sm:max-w-xs" value={child?.id ?? ''} onChange={e => setChildId(e.target.value)} aria-label="Select child">
                    {children.map(c => <option key={c.id} value={c.id}>{c.full_name}{c.grade ? ` · ${c.grade}` : ''}</option>)}
                  </Select>
                )}
                {child && (
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-indigo-600 to-navy-900 p-5 text-white shadow-lift">
                    <div className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-cyan-300/25 blur-2xl" />
                    <div className="pointer-events-none absolute inset-0 bg-grid-light opacity-30" />
                    <div className="relative flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-sm font-extrabold ring-1 ring-inset ring-white/20">
                          {firstName.slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200">Bus status</p>
                          <p className="text-xs font-semibold text-blue-50">{child.full_name}</p>
                        </div>
                      </div>
                      <StudentBadge s={status} />
                    </div>
                    <p className="relative mt-4 font-display text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{busMessage}</p>
                    <p className="relative mt-1.5 flex items-center gap-1.5 text-xs text-blue-100">
                      <Clock size={14} />
                      {activeTrip && etaMinutes != null ? `Estimated arrival: ~${etaMinutes} min (estimate)` : busHint}
                    </p>
                    {activeTrip && etaMinutes != null && <p className="relative mt-1 text-[11px] text-blue-200/90">{busHint}</p>}

                    <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-xs">
                      {[
                        { icon: <Bus size={14} />, label: 'Bus', value: bus?.number ?? '—' },
                        { icon: <RouteIcon size={14} />, label: 'Route', value: route?.name ?? '—' },
                        { icon: <UserRound size={14} />, label: 'Driver', value: driver?.full_name ?? '—' },
                      ].map(item => (
                        <div key={item.label} className="min-w-0">
                          <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200">{item.icon} {item.label}</p>
                          <p className="mt-0.5 truncate font-semibold text-white" title={item.value}>{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {child && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5"><MapPin size={13} /> Pickup stop: <strong className="font-semibold text-navy-900 dark:text-slate-200">{childStop?.name ?? 'Not assigned yet'}</strong></span>
                    {activeTrip && status === 'on_board' && <span className="text-[11px]">Awaiting driver drop-off confirmation</span>}
                  </div>
                )}
              </>
            )}
          </Card>

          {/* --------------------------------- Live map -------------------------------- */}
          <Card
            title="Live Bus Location"
            subtitle={mapStops.length ? `${mapStops.length} planned stops` : 'No route to show yet'}
            actions={activeTrip
              ? <Badge tone={anomaly ? 'red' : 'green'} dot>{anomaly ? 'Off planned route' : 'Live'}</Badge>
              : <Badge tone="slate">Idle</Badge>}
          >
            <LiveMap
              stops={mapStops}
              position={activeTrip ? currentPosition : null}
              anomaly={anomaly}
              routes={data.routes.filter(r => r.id !== (route?.id ?? childRoute?.id)).map(r => ({ id: r.id, name: r.name, stops: r.stops }))}
              updatedAt={activeTrip ? lastPingAt : null}
              height={300}
              emptyTitle="No route to show yet"
              emptyText="The bus map appears once your child is linked to a pickup stop on a planned route."
            />
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              ETA is an estimate from remaining route distance and historical trip duration, not a guaranteed arrival time.
              {activeTrip && lastPingAt ? ` Last GPS update ${relativeTime(lastPingAt)}.` : ''}
            </p>
          </Card>

          {/* --------------------------------- Timeline -------------------------------- */}
          <Card title="Safety Event Timeline" subtitle="Recent incidents and your child's check-ins">
            {!timeline.length ? (
              <EmptyState title="No safety events yet" description="Pickup, drop-off and incident updates will appear here as the school day progresses." />
            ) : (
              <ol className="relative ml-1 space-y-4 border-l-2 border-slate-100 pl-5 dark:border-white/[0.07]">
                {timeline.map(e => (
                  <li key={e.key} className="relative">
                    <span className={cx('absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white dark:ring-navy-900', e.dot)} />
                    <p className="text-xs font-semibold text-navy-900 dark:text-white">{e.title}</p>
                    {e.detail && <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{e.detail}</p>}
                    <p className="mt-1 text-[10px] text-slate-400">{dateTime(e.at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          {/* ------------------------------ Safety actions ----------------------------- */}
          <Card title="Safety Actions" subtitle="Emergency assistance & alert preferences">
            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
              <Button variant="danger" onClick={() => setConfirmSos(true)} className="flex-1">
                <ShieldAlert size={16} /> Emergency SOS
              </Button>
              <Button
                variant="secondary"
                onClick={() => void enablePush()}
                disabled={!pushSupported || pushBlocked || pushOn}
                className="flex-1"
              >
                {pushOn ? <BellRing size={15} /> : <Bell size={15} />}
                {pushOn ? 'Browser alerts on' : pushBlocked ? 'Alerts blocked' : 'Enable browser alerts'}
              </Button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              SOS files a high-priority incident for administrators. Browser alerts appear only while this page is open in a tab; allow notifications when your browser asks.
              {pushBlocked ? ' Notifications are currently blocked in your browser settings.' : ''}
              {!pushSupported ? ' This browser does not support notifications.' : ''}
            </p>
          </Card>

          {/* ------------------------------- Notifications ----------------------------- */}
          <Card
            title="Notifications"
            subtitle={unread ? `${unread} unread` : 'You are all caught up'}
            actions={unread > 0 ? <Button size="sm" variant="ghost" onClick={() => void markAllNotificationsRead()}>Mark all read</Button> : undefined}
          >
            {!notices.length ? (
              <EmptyState icon={<Bell size={20} />} title="No notifications" description="Pickup, drop-off and SOS confirmations from the school will appear here." />
            ) : (
              <div className="space-y-2">
                {notices.map(n => (
                  <div key={n.id} className={cx(
                    'flex items-start gap-2.5 rounded-xl border p-3 transition',
                    n.read_at
                      ? 'border-slate-200/70 dark:border-white/[0.06]'
                      : 'border-brand-200 bg-brand-50/50 dark:border-brand-500/25 dark:bg-brand-500/[0.07]',
                  )}>
                    <span className={cx('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg', n.read_at ? 'bg-slate-100 text-slate-400 dark:bg-white/[0.05]' : 'bg-white text-brand-600 shadow-sm dark:bg-navy-800 dark:text-blue-300')}>
                      <Bell size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className={cx('text-xs font-semibold', n.read_at ? 'text-slate-500 dark:text-slate-400' : 'text-navy-900 dark:text-white')}>{n.title}</p>
                        <Badge tone={NOTICE_TONES[n.kind]}>{n.kind}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{n.message}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{dateTime(n.created_at)}</p>
                    </div>
                    {!n.read_at && (
                      <button type="button" onClick={() => void markNotificationRead(n.id)}
                        className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold text-brand-600 transition hover:bg-brand-50 dark:text-blue-300 dark:hover:bg-white/[0.06]">
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* -------------------------------- Trip history ----------------------------- */}
          <Card title="Trip History" subtitle="Recent completed journeys">
            {!history.length ? (
              <EmptyState title="No past trips" description="Completed trips for your child's route will be listed here." />
            ) : (
              <div className="space-y-2">
                {history.map(t => {
                  const tRoute = routeOfTrip(data, t);
                  const mins = durationMinutes(t);
                  return (
                    <div key={t.id} className="rounded-xl border border-slate-200/80 p-3 dark:border-white/[0.06]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-navy-900 dark:text-white">
                          <CheckCircle2 size={14} className="text-emerald-500" /> {tRoute?.name ?? 'Route'}
                        </span>
                        <Badge tone="green">Completed</Badge>
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{dateTime(t.started_at)}</span>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span>{busOfTrip(data, t)?.number ?? 'Bus'}</span>
                        {mins != null && <><span className="text-slate-300 dark:text-slate-600">·</span><span>{mins} min</span></>}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSos}
        title="Send an emergency SOS?"
        description="This alerts school administrators with high priority and logs your account as the reporter. If anyone is in immediate danger, also call your local emergency number."
        confirmLabel="Send SOS"
        busy={sendingSos}
        onConfirm={() => void sendSos()}
        onClose={() => setConfirmSos(false)}
      />
    </div>
  );
}
