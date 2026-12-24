import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Clock, MapPin, Navigation, Play, Radio, Route as RouteIcon, ShieldAlert, Square,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import {
  AppBanner, Badge, Button, Card, ConfirmDialog, EmptyState, StudentBadge, Textarea,
  dateTime, relativeTime, time,
} from '../components/ui';
import { deviationMetres, predictEta } from '../lib/geo';
import { busOfTrip, completedTripDurations, routeOfTrip } from '../lib/selectors';
import type { StudentStatus } from '../types';

const GPS_PERMISSION_DENIED = 1;

export default function DriverPreview() {
  const {
    data, session, activeTrips, currentPosition, currentDeviation, etaMinutes, lastPingAt,
    startTrip, endTrip, setStudentStatus, reportIncident, pushLocation,
  } = useApp();
  const [text, setText] = useState('');
  const [gpsOn, setGpsOn] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pendingStudent, setPendingStudent] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [ending, setEnding] = useState(false);
  const [sendingSos, setSendingSos] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmSos, setConfirmSos] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const watchId = useRef<number | null>(null);
  const lastSent = useRef<number>(0);

  // Only show this driver's own trips, even if RLS ever exposes more.
  const myTrip = activeTrips.find(t => t.driver_id === session?.userId) ?? null;
  const scheduled = useMemo(
    () => data.trips
      .filter(t => t.status === 'scheduled' && t.driver_id === session?.userId)
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()),
    [data.trips, session?.userId],
  );
  const nextScheduled = scheduled[0];
  const previewTrip = myTrip ?? nextScheduled;
  const route = previewTrip ? routeOfTrip(data, previewTrip) : undefined;
  const threshold = route?.deviation_threshold_m ?? 200;
  const anomaly = Boolean(myTrip) && currentDeviation > threshold;
  const bus = previewTrip ? busOfTrip(data, previewTrip) : undefined;

  const studentsOnRoute = previewTrip && route
    ? data.students.filter(s => s.stop_id && route.stops.some(stop => stop.id === s.stop_id))
    : data.students;
  const onboardCount = myTrip
    ? data.studentStatuses.filter(s => s.trip_id === myTrip.id && s.status === 'on_board').length
    : 0;

  // Keep a ticking clock so "Start" unlocks when the scheduled time arrives.
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(tick);
  }, []);

  // GPS callback reads live values from refs so the watcher never restarts on data refresh.
  const stopsRef = useRef(route?.stops ?? []);
  stopsRef.current = route?.stops ?? [];
  const historyRef = useRef<number[]>([]);
  const history = useMemo(
    () => (route ? completedTripDurations(data, route.id) : []),
    [data, route],
  );
  historyRef.current = history;
  const startedAtRef = useRef<string | null>(null);
  startedAtRef.current = myTrip?.started_at ?? null;

  useEffect(() => {
    const tripId = myTrip?.id;
    if (!tripId || !gpsOn) return;
    if (!('geolocation' in navigator)) {
      setGpsError('This browser does not support location sharing.');
      setGpsOn(false);
      return;
    }
    setGpsError(null);
    watchId.current = navigator.geolocation.watchPosition(
      pos => {
        const current = Date.now();
        // Throttle writes: at most one GPS ping every 5 seconds.
        if (current - lastSent.current < 5000) return;
        lastSent.current = current;
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const stops = stopsRef.current;
        const dev = deviationMetres(point, stops);
        const eta = predictEta(point, stops, historyRef.current, startedAtRef.current).minutes;
        void pushLocation(tripId, point, dev, eta);
      },
      err => {
        setGpsError(
          err.code === GPS_PERMISSION_DENIED
            ? 'Location permission was denied. Allow location access in your browser settings, then try again.'
            : err.code === 2
              ? 'Your device could not determine a position. Move to an open area and try again.'
              : 'Location request timed out. Please try again.',
        );
        setGpsOn(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15_000 },
    );
    return () => {
      if (watchId.current !== null) {
        navigator.geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
    };
  }, [myTrip?.id, gpsOn, pushLocation]);

  const handleStart = async (tripId: string) => {
    setStartingId(tripId);
    lastSent.current = 0;
    await startTrip(tripId);
    setStartingId(null);
  };

  const handleEnd = async () => {
    if (!myTrip) return;
    setEnding(true);
    const ok = await endTrip(myTrip.id);
    setEnding(false);
    setConfirmEnd(false);
    if (ok) {
      setGpsOn(false);
      setGpsError(null);
      lastSent.current = 0;
    }
  };

  const mark = async (studentId: string, status: StudentStatus) => {
    if (!myTrip) return;
    setPendingStudent(studentId);
    await setStudentStatus(myTrip.id, studentId, status);
    setPendingStudent(null);
  };

  const submitIncident = async () => {
    const description = text.trim();
    if (description.length < 5) return;
    const ok = await reportIncident(description, myTrip?.id ?? null);
    if (ok) setText('');
  };

  const sendSos = async () => {
    setSendingSos(true);
    const ok = await reportIncident('SOS: driver emergency alert', myTrip?.id ?? null);
    setSendingSos(false);
    if (ok) setConfirmSos(false);
  };

  const bannerTitle = myTrip
    ? `On the road${route ? ` · ${route.name}` : ''}`
    : nextScheduled
      ? `Next departure at ${time(nextScheduled.scheduled_at)}`
      : 'Every stop, on track.';
  const bannerText = myTrip
    ? 'Share phone GPS, check students in at each stop and report anything unusual in real time.'
    : 'Start your assigned trip, share phone GPS, check students in and report incidents in real time.';

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <AppBanner eyebrow="Driver Console" title={bannerTitle} description={bannerText} />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          {/* ------------------------------ Trip control ----------------------------- */}
          <Card
            title="Trip Control"
            subtitle={myTrip
              ? `${bus?.number ?? 'Bus'} · ${route?.name ?? 'Assigned route'}`
              : nextScheduled
                ? 'Your next assigned trip'
                : 'No trip in progress'}
            actions={myTrip ? <Badge tone="green" dot>Active</Badge> : <Badge tone="slate">Idle</Badge>}
          >
            {myTrip ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">Trip in progress</p>
                    <p className="font-display mt-0.5 text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">
                      {bus?.number ?? 'Bus'}
                      <span className="ml-1.5 text-sm font-medium text-slate-400">· {route?.name ?? 'Route'}</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock size={12} /> Started {time(myTrip.started_at)}
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      {lastPingAt ? `last GPS ${relativeTime(lastPingAt)}` : 'no GPS ping yet'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950/60">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">ETA (estimate)</p>
                    <p className="font-display mt-1 text-base font-extrabold tabular">{etaMinutes != null ? `~${etaMinutes} min` : 'Calculating'}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950/60">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Off-route</p>
                    <p className={`font-display mt-1 text-base font-extrabold tabular ${anomaly ? 'text-rose-600 dark:text-rose-300' : ''}`}>{currentDeviation} m</p>
                  </div>
                  <div className="col-span-2 rounded-xl bg-slate-50 p-3 sm:col-span-1 dark:bg-navy-950/60">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Phone GPS</p>
                    <p className={`font-display mt-1 flex items-center gap-1.5 text-base font-extrabold ${gpsOn ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-300'}`}>
                      <Radio size={14} /> {gpsOn ? 'Sharing' : 'Paused'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button variant={gpsOn ? 'secondary' : 'primary'} onClick={() => setGpsOn(v => !v)}>
                    <Navigation size={15} /> {gpsOn ? 'Pause phone GPS' : 'Share phone GPS'}
                  </Button>
                  <Button variant="danger" onClick={() => setConfirmEnd(true)}>
                    <Square size={14} /> End trip
                  </Button>
                </div>

                {gpsError && (
                  <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {gpsError}
                  </p>
                )}
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  GPS is sent at most once every 5 seconds. ETA blends remaining route distance with completed trips on this route — it is an estimate, not a guaranteed arrival time.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-2xl border border-dashed border-slate-200 p-4 dark:border-white/10">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-300">
                  <RouteIcon size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy-900 dark:text-white">No trip in progress</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {nextScheduled
                      ? 'Your assigned trip is listed below. Start it when it is time to depart.'
                      : 'Your administrator must assign a route, bus and departure time before you can start a trip.'}
                  </p>
                </div>
              </div>
            )}

            {scheduled.length > 0 && (
              <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Upcoming assigned trips</p>
                {scheduled.map(t => {
                  const tRoute = routeOfTrip(data, t);
                  const tBus = busOfTrip(data, t);
                  const due = new Date(t.scheduled_at).getTime() <= now;
                  const busy = startingId === t.id;
                  return (
                    <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{tRoute?.name ?? 'Route'} <span className="font-normal text-slate-400">· {tBus?.number ?? 'Bus'}</span></p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{dateTime(t.scheduled_at)}{due ? ' · ready to start' : ' · not due yet'}</p>
                      </div>
                      <Button size="sm" disabled={!due || busy} onClick={() => void handleStart(t.id)}>
                        {busy ? 'Starting…' : due ? <><Play size={13} /> Start trip</> : <><Clock size={13} /> Starts {time(t.scheduled_at)}</>}
                      </Button>
                    </div>
                  );
                })}
                {scheduled.some(t => new Date(t.scheduled_at).getTime() > now) && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Trips unlock automatically at their scheduled departure time.</p>
                )}
              </div>
            )}
          </Card>

          {/* --------------------------------- Live map -------------------------------- */}
          <Card
            title="Live GPS & Route"
            subtitle="Deviation is measured against planned route segments"
            actions={<Badge tone={myTrip ? (gpsOn ? 'green' : 'amber') : 'slate'} dot>{myTrip ? (gpsOn ? 'GPS sharing' : 'GPS paused') : 'Map preview'}</Badge>}
          >
            <LiveMap
              stops={route?.stops ?? []}
              position={myTrip ? currentPosition : null}
              anomaly={anomaly}
              routes={data.routes.filter(r => r.id !== route?.id).map(r => ({ id: r.id, name: r.name, stops: r.stops }))}
              updatedAt={myTrip ? lastPingAt : null}
              height={310}
              emptyTitle="No route assigned"
              emptyText="Map preview appears once an administrator assigns a route with stops to your trip."
            />
            {myTrip && (
              <p className={`mt-3 flex items-center gap-1.5 text-xs ${anomaly ? 'font-semibold text-rose-600 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}>
                <AlertTriangle size={14} /> {currentDeviation} m from route · threshold {threshold} m
              </p>
            )}
          </Card>

          {/* --------------------------- Student pickup/drop --------------------------- */}
          <Card
            title="Student Pickup & Drop-off"
            subtitle="Updates sync to parent apps in real time"
            actions={myTrip ? <Badge tone="blue">{onboardCount} on board</Badge> : undefined}
          >
            {!previewTrip ? (
              <EmptyState title="No students to check in" description="Once a trip is assigned, students on its route appear here for pickup and drop-off check-ins." />
            ) : !studentsOnRoute.length ? (
              <EmptyState title="No students on this route" description="Assign students to stops on this route in Admin → Students." />
            ) : (
              <div className="space-y-2.5">
                {!myTrip && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                    Check-ins unlock when the trip starts.
                  </p>
                )}
                {studentsOnRoute.map(st => {
                  const status = myTrip
                    ? data.studentStatuses.find(x => x.trip_id === myTrip.id && x.student_id === st.id)?.status
                    : undefined;
                  const state: StudentStatus = status ?? 'waiting';
                  const stop = route?.stops.find(x => x.id === st.stop_id);
                  const busy = pendingStudent === st.id;
                  return (
                    <div key={st.id} className="rounded-xl border border-slate-200 p-3 dark:border-white/[0.07]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{st.full_name}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <MapPin size={11} /> {stop ? `${stop.seq}. ${stop.name}` : 'No pickup stop'} {st.grade ? `· ${st.grade}` : ''}
                          </p>
                        </div>
                        <StudentBadge s={status} />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {state === 'waiting' && (
                          <>
                            <Button size="sm" disabled={!myTrip || busy} onClick={() => void mark(st.id, 'on_board')}>
                              {busy ? 'Saving…' : 'Picked up'}
                            </Button>
                            <Button size="sm" variant="secondary" disabled={!myTrip || busy} onClick={() => void mark(st.id, 'absent')}>Absent</Button>
                          </>
                        )}
                        {state === 'on_board' && (
                          <Button size="sm" variant="success" disabled={!myTrip || busy} onClick={() => void mark(st.id, 'dropped')}>
                            {busy ? 'Saving…' : 'Mark dropped off'}
                          </Button>
                        )}
                        {state === 'absent' && (
                          <Button size="sm" variant="secondary" disabled={!myTrip || busy} onClick={() => void mark(st.id, 'on_board')}>
                            {busy ? 'Saving…' : 'Picked up instead'}
                          </Button>
                        )}
                        {state === 'dropped' && (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300">Drop-off confirmed</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          {/* --------------------------- Incident reporting --------------------------- */}
          <Card title="Report an Incident" subtitle="AI suggests category, priority and a short summary">
            <Textarea
              rows={3}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="What happened? e.g. Traffic jam near Park Gate"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={text.trim().length < 5} onClick={() => void submitIncident()}>Send report</Button>
              <Button variant="danger" onClick={() => setConfirmSos(true)}><ShieldAlert size={15} /> SOS</Button>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Reports are saved to the active trip (or unlinked when no trip is running) and triaged by the SafeRoute Edge Function.
            </p>

            {data.incidents.length > 0 && (
              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Recent reports</p>
                {data.incidents.slice(0, 3).map(i => (
                  <div key={i.id} className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950/50">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={i.priority === 'high' ? 'red' : i.priority === 'medium' ? 'amber' : 'slate'}>{i.priority}</Badge>
                      <span className="text-xs font-semibold text-navy-900 dark:text-white">{i.category}</span>
                      <span className="ml-auto text-[10px] text-slate-400">{time(i.created_at)}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{i.summary ?? i.description}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{i.ai_source === 'llm' ? 'LLM classified' : 'Rule-based triage'}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* ------------------------------ Assigned route ---------------------------- */}
          <Card title="Assigned Route" subtitle={route ? `${route.stops.length} planned stops` : undefined}>
            {!route || !route.stops.length ? (
              <EmptyState title="No route assigned" description="Your route and stop sequence will appear here once an administrator schedules a trip." />
            ) : (
              <ol className="relative space-y-2.5">
                {route.stops.map((s, i) => (
                  <li key={s.id} className="relative flex items-start gap-3">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white shadow-sm ${i === route.stops.length - 1 ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-gradient-to-br from-brand-500 to-indigo-600'}`}>{s.seq}</span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="truncate text-sm font-medium text-navy-900 dark:text-white">{s.name}</p>
                      <p className="text-[10px] text-slate-400">{i === route.stops.length - 1 ? 'Final stop · ' : ''}{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmEnd}
        title="End this trip?"
        description="Ending the trip stops live tracking for this vehicle and notifies parents that the journey is complete. This cannot be undone."
        confirmLabel="End trip"
        busy={ending}
        onConfirm={() => void handleEnd()}
        onClose={() => setConfirmEnd(false)}
      />
      <ConfirmDialog
        open={confirmSos}
        title="Send an emergency SOS?"
        description="This files a high-priority SOS incident visible to administrators and stops nothing else — keep driving safely and contact emergency services if anyone is in danger."
        confirmLabel="Send SOS"
        busy={sendingSos}
        onConfirm={() => void sendSos()}
        onClose={() => setConfirmSos(false)}
      />
    </div>
  );
}
