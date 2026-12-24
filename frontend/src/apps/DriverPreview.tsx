import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MapPin, Navigation, Play, Radio, ShieldAlert, Square } from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import { AppBanner, Badge, Button, Card, EmptyState, Input, StudentBadge, dateTime, time } from '../components/ui';
import { deviationMetres, predictEta } from '../lib/geo';
import { busOfTrip, routeOfTrip } from '../lib/selectors';
import type { Point } from '../types';

export default function DriverPreview() {
  const { data, session, activeTrip, currentPosition, currentDeviation, etaMinutes,
    startTrip, endTrip, setStudentStatus, reportIncident, pushLocation } = useApp();
  const [text, setText] = useState('');
  const [gpsOn, setGpsOn] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const lastSent = useRef<number>(0);
  const scheduledTrip = data.trips.find(t => t.status === 'scheduled' && t.driver_id === session?.userId);
  const assignedTrip = activeTrip ?? scheduledTrip;
  const route = assignedTrip ? routeOfTrip(data, assignedTrip) : undefined;
  const studentsOnRoute = assignedTrip && route
    ? data.students.filter(s => s.stop_id && route.stops.some(stop => stop.id === s.stop_id)) : data.students;

  useEffect(() => {
    if (!activeTrip || !route || !gpsOn || !('geolocation' in navigator)) return;
    watchId.current = navigator.geolocation.watchPosition(
      pos => {
        // Efficient throttling: at most one GPS write every 5 seconds
        if (Date.now() - lastSent.current < 5000) return;
        lastSent.current = Date.now();
        const point: Point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const dev = deviationMetres(point, route.stops);
        const eta = predictEta(point, route.stops, [24], activeTrip.started_at).minutes;
        void pushLocation(activeTrip.id, point, dev, eta);
      },
      err => { setGpsError(err.message); setGpsOn(false); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 },
    );
    return () => { if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current); };
  }, [activeTrip, route, gpsOn, pushLocation]);

  const sos = () => {
    if (window.confirm('Send an emergency SOS alert to administrators?')) {
      void reportIncident('SOS: driver emergency alert');
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <AppBanner eyebrow="Driver Console" title="Every stop, on track." />
      <Card title="Trip Control" subtitle={activeTrip ? `Bus ${busOfTrip(data, activeTrip)?.number} · ${route?.name}` : 'Ready to depart'}>
        {activeTrip ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-navy-950/60 p-3"><p className="text-slate-500">Status</p><p className="font-bold mt-1 flex items-center gap-1"><Radio size={13} className="text-emerald-500" /> Active</p></div>
              <div className="rounded-xl bg-slate-50 dark:bg-navy-950/60 p-3"><p className="text-slate-500">ETA (estimate)</p><p className="font-bold mt-1">{etaMinutes != null ? `~${etaMinutes} min` : 'Calculating'}</p></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={() => { setGpsOn(false); void endTrip(activeTrip.id); }}><Square size={14} /> End trip</Button>
              <Button variant="secondary" onClick={() => setGpsOn(!gpsOn)}><Navigation size={14} /> {gpsOn ? 'Stop phone GPS' : 'Share phone GPS'}</Button>
            </div>
            {gpsError && <p className="text-xs text-rose-600">Location sharing stopped: {gpsError}</p>}
          </div>
        ) : scheduledTrip ? (
          <div className="space-y-3">
            <p className="text-sm">{route?.name ?? 'Assigned route'} · Bus {busOfTrip(data, scheduledTrip)?.number ?? 'assigned'}</p>
            <Button onClick={() => void startTrip(scheduledTrip.id)}><Play size={15} /> Start assigned trip</Button>
          </div>
        ) : (
          <EmptyState title="No scheduled trip" description="Your administrator must assign a route and bus before you can start a trip." />
        )}
      </Card>

      <Card title="Live GPS & Route" subtitle="Deviation is measured against planned route segments">
        <LiveMap stops={route?.stops ?? []} position={currentPosition}
          anomaly={currentDeviation > (route?.deviation_threshold_m ?? 200)} height={260} />
        {activeTrip && <p className={`mt-2 text-xs flex items-center gap-1.5 ${currentDeviation > (route?.deviation_threshold_m ?? 200) ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
          <AlertTriangle size={14} /> {currentDeviation} m from route · threshold {route?.deviation_threshold_m ?? 200} m
        </p>}
      </Card>

      <Card title="Assigned Route">
        {!route ? <EmptyState title="No route assigned" description="Create a route in Admin." /> :
          <ol className="space-y-2">{route.stops.map(s => <li key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-navy-700 p-2.5 text-xs">
            <span className="w-6 h-6 rounded-lg bg-brand-600 text-white grid place-items-center font-bold">{s.seq}</span>
            <span className="flex-1 font-medium">{s.name}</span><MapPin size={13} className="text-slate-400" />
          </li>)}</ol>}
      </Card>

      <Card title="Student Pickup & Drop-off" subtitle="Updates sync to parent apps in real time">
        {!studentsOnRoute.length ? <EmptyState title="No students on this route" description="Assign students to route stops in Admin." /> :
          <div className="space-y-3">{studentsOnRoute.map(st => {
            const stStatus = activeTrip ? data.studentStatuses.find(x => x.trip_id === activeTrip.id && x.student_id === st.id)?.status : undefined;
            return <div key={st.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{st.full_name}</p><StudentBadge s={stStatus} /></div>
              <div className="mt-2 flex gap-2">
                <Button size="sm" disabled={!activeTrip || stStatus !== undefined} onClick={() => void setStudentStatus(activeTrip!.id, st.id, 'on_board')}>Picked up</Button>
                <Button size="sm" variant="secondary" disabled={!activeTrip || stStatus !== 'on_board'} onClick={() => void setStudentStatus(activeTrip!.id, st.id, 'dropped')}>Dropped</Button>
              </div>
            </div>;
          })}</div>}
      </Card>

      <Card title="Report an Incident" subtitle="AI suggests category, priority and a short summary">
        <textarea rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="What happened? e.g. Traffic jam near Park Gate"
          className="w-full rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950/60 px-3 py-2 text-sm" />
        <div className="mt-2 flex gap-2">
          <Button disabled={text.trim().length < 5} onClick={() => { void reportIncident(text.trim()); setText(''); }}>Send report</Button>
          <Button variant="danger" onClick={sos}><ShieldAlert size={14} /> SOS</Button>
        </div>
        {data.incidents.length > 0 && <div className="mt-4 border-t border-slate-100 dark:border-navy-800 pt-3 space-y-2">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Recent reports</p>
          {data.incidents.slice(0, 3).map(i => <div key={i.id} className="text-xs">
            <Badge tone={i.priority === 'high' ? 'red' : i.priority === 'medium' ? 'amber' : 'slate'}>{i.priority}</Badge>{' '}
            <span className="font-medium">{i.category}</span> · <span className="text-slate-500">{time(i.created_at)}</span>
            <p className="text-slate-500 mt-0.5">{i.summary}</p>
          </div>)}
        </div>}
      </Card>
    </div>
  );
}
