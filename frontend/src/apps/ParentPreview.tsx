import { useEffect, useState } from 'react';
import { Bell, Bus, CheckCircle2, Clock, MapPin, ShieldAlert, UserRound } from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import { AppBanner, Badge, Button, Card, EmptyState, Select, StudentBadge, dateTime, time } from '../components/ui';
import { busOfTrip, driverOfTrip, routeOfTrip, stopById } from '../lib/selectors';

export default function ParentPreview() {
  const { data, session, activeTrip, currentPosition, currentDeviation, etaMinutes, reportIncident, markNotificationRead } = useApp();
  const children = data.students.filter(s => s.parent_id === session?.userId);
  const [childId, setChildId] = useState<string>('');
  const [pushOn, setPushOn] = useState(typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const child = children.find(c => c.id === childId) ?? children[0];
  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;
  const status = activeTrip && child ? data.studentStatuses.find(s => s.trip_id === activeTrip.id && s.student_id === child.id)?.status : undefined;
  const notices = data.notifications;
  const history = data.trips.filter(t => t.status === 'completed').slice(0, 6);
  const childIncidents = data.incidents.filter(i => i.trip_id === activeTrip?.id || i.priority === 'high');

  useEffect(() => {
    if (activeTrip && child && status === 'on_board' && pushOn && typeof Notification !== 'undefined') {
      // Browser notification is shown while this page is open.
      const key = `sr-notified-${child.id}-${activeTrip.id}`;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        new Notification('SafeRoute AI · Pickup confirmed', { body: `${child.full_name} boarded the bus.` });
      }
    }
  }, [status, activeTrip, child, pushOn]);

  const enablePush = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setPushOn(perm === 'granted');
  };

  const sos = () => {
    if (window.confirm('Send an emergency SOS to the operations centre?')) {
      void reportIncident(`SOS from parent${child ? ` of ${child.full_name}` : ''}: emergency assistance requested`);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <AppBanner eyebrow="Parent Safety Hub" title="Your child's journey, live." />
      <Card title="My Child" subtitle="Live school bus tracking">
        {!children.length ? <EmptyState title="No linked children" description="In live mode, link a student to your parent account in Admin." /> : <>
          <Select className="w-full" value={child?.id ?? ''} onChange={e => setChildId(e.target.value)}>
            {children.map(c => <option key={c.id} value={c.id}>{c.full_name}{c.grade ? ` · ${c.grade}` : ''}</option>)}
          </Select>
          {child && <div className="mt-4 rounded-xl bg-gradient-to-br from-brand-600 to-navy-900 text-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-blue-100 uppercase tracking-wider">Bus status</span>
              <StudentBadge s={status} />
            </div>
            <p className="mt-2 text-xl font-bold">{activeTrip ? 'Bus is on the way' : 'No active trip'}</p>
            <p className="mt-1 text-xs text-blue-100 flex items-center gap-1.5">
              <Clock size={14} /> {activeTrip && etaMinutes != null ? `Estimated arrival: ~${etaMinutes} min (estimate)` : 'Tracking starts when the driver begins the trip'}
            </p>
            <div className="mt-3 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5"><Bus size={14} /> {activeTrip ? busOfTrip(data, activeTrip)?.number : '—'}</span>
              <span className="flex items-center gap-1.5"><UserRound size={14} /> {activeTrip ? driverOfTrip(data, activeTrip)?.full_name : '—'}</span>
            </div>
          </div>}
          {child && <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1"><MapPin size={13} /> Pickup: {stopById(data, child.stop_id)?.name ?? 'Unassigned'}</span>
            {activeTrip && status === 'on_board' && <span>Awaiting driver drop-off confirmation</span>}
          </div>}
        </>}
      </Card>

      <Card title="Live Bus Location" actions={activeTrip ? <Badge tone="green">Live</Badge> : <Badge tone="slate">Idle</Badge>}>
        <LiveMap stops={route?.stops ?? data.routes[0]?.stops ?? []} position={currentPosition}
          anomaly={currentDeviation > (route?.deviation_threshold_m ?? 200)} height={260} />
        <p className="mt-2 text-[11px] text-slate-500">ETA is an estimate from route distance and historical trip duration, not a guaranteed arrival time.</p>
      </Card>

      <Card title="Safety Actions" subtitle="Emergency assistance & notifications">
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" onClick={sos} className="flex-1"><ShieldAlert size={15} /> Emergency SOS</Button>
          <Button variant="secondary" onClick={() => void enablePush()}><Bell size={15} /> {pushOn ? 'Browser alerts on' : 'Enable browser alerts'}</Button>
        </div>
        <div className="mt-4 space-y-2">
          {notices.slice(0, 4).map(n => <div key={n.id} className="rounded-xl bg-slate-50 dark:bg-navy-950/60 p-3 flex items-start gap-2">
            <Bell size={14} className="text-brand-600 mt-0.5 shrink-0" />
            <div className="flex-1"><p className="text-xs font-semibold">{n.title}</p><p className="text-[11px] text-slate-500 mt-0.5">{n.message}</p></div>
            {!n.read_at && <button className="text-[10px] text-brand-600" onClick={() => void markNotificationRead(n.id)}>Read</button>}
          </div>)}
          {!notices.length && <EmptyState title="No notifications" description="Pickup and drop confirmations will appear here." />}
        </div>
      </Card>

      <Card title="Safety Event Timeline">
        <div className="space-y-3 border-l-2 border-slate-200 dark:border-navy-700 pl-4">
          {[...data.incidents.slice(0, 3).map(i => ({ time: i.created_at, text: `${i.category}: ${i.summary ?? i.description}` })),
            ...data.studentStatuses.filter(s => s.student_id === child?.id).map(s => ({ time: s.updated_at, text: `${child?.full_name}: ${s.status.replace('_', ' ')}` })),
          ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 6).map((e, idx) => (
            <div key={idx} className="relative"><span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-brand-600" />
              <p className="text-xs">{e.text}</p><p className="text-[10px] text-slate-400">{time(e.time)}</p>
            </div>
          ))}
          {!data.incidents.length && !data.studentStatuses.length && <p className="text-xs text-slate-500">No safety events yet.</p>}
        </div>
      </Card>

      <Card title="Trip History">
        {!history.length ? <EmptyState title="No past trips" description="Completed trips will be listed here." /> :
          <div className="space-y-2">{history.map(t => <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-navy-700 p-3 text-xs">
            <span><CheckCircle2 size={13} className="inline text-emerald-500 mr-1" />{dateTime(t.started_at)}</span>
            <span className="text-slate-500">{busOfTrip(data, t)?.number} · {routeOfTrip(data, t)?.name}</span>
          </div>)}</div>}
      </Card>
    </div>
  );
}
