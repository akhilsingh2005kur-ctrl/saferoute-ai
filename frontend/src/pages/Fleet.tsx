import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CalendarClock, Check, Clock, Gauge, Navigation, Radio, RotateCcw, Save, Square,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import {
  AppBanner, Badge, Button, Card, ConfirmDialog, EmptyState, Input, Segmented, StatCard,
  dateTime, time,
} from '../components/ui';
import { busOfTrip, driverOfTrip, routeOfTrip } from '../lib/selectors';

const MIN_THRESHOLD = 50;
const MAX_THRESHOLD = 2000;

export default function Fleet() {
  const {
    data, activeTrip, activeTrips, focusTrip, currentPosition, currentDeviation, etaMinutes,
    lastPingAt, endTrip, saveRoute,
  } = useApp();
  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;
  const threshold = route?.deviation_threshold_m ?? 200;
  const anomaly = Boolean(activeTrip) && currentDeviation > threshold;
  const trail = useMemo(
    () => data.locations
      .filter(l => l.trip_id === activeTrip?.id)
      .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()),
    [data.locations, activeTrip?.id],
  );
  const upcoming = useMemo(
    () => data.trips
      .filter(t => t.status === 'scheduled')
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
      .slice(0, 5),
    [data.trips],
  );

  const [draft, setDraft] = useState('');
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);

  // Keep the input in sync with the saved threshold for the focused route.
  useEffect(() => {
    setDraft(route ? String(route.deviation_threshold_m) : '');
  }, [route?.id, route?.deviation_threshold_m]);

  const parsed = Number(draft);
  const draftValid = draft.trim() !== '' && Number.isFinite(parsed) && parsed >= MIN_THRESHOLD && parsed <= MAX_THRESHOLD;
  const roundedDraft = draftValid ? Math.round(parsed) : NaN;
  const thresholdDirty = Boolean(route) && draftValid && roundedDraft !== route?.deviation_threshold_m;
  const showThresholdError = Boolean(route) && draft.trim() !== '' && !draftValid;

  const saveThreshold = async () => {
    if (!route || !thresholdDirty || !draftValid) return;
    setSavingThreshold(true);
    await saveRoute({
      id: route.id,
      name: route.name,
      average_duration_min: route.average_duration_min,
      deviation_threshold_m: roundedDraft,
    });
    setSavingThreshold(false);
  };

  const handleEnd = async () => {
    if (!activeTrip) return;
    setEnding(true);
    await endTrip(activeTrip.id);
    setEnding(false);
    setConfirmEnd(false);
  };

  return (
    <div className="space-y-5">
      <AppBanner
        eyebrow="Live Fleet"
        title={activeTrip
          ? `Tracking ${busOfTrip(data, activeTrip)?.number ?? 'bus'} on ${route?.name ?? 'the route'}`
          : 'Every bus on one live map.'}
        description="Monitor GPS, route deviation and active trips in real time. Alerts are logged automatically when a bus drifts past its route's deviation threshold."
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Fleet size" value={data.buses.length} hint={`${activeTrips.length} active trip${activeTrips.length === 1 ? '' : 's'}`} icon={<Navigation size={19} />} tone="blue" />
        <StatCard label="Active trips" value={activeTrips.length} hint={upcoming.length ? `${upcoming.length} scheduled next` : 'Nothing scheduled'} icon={<Radio size={19} />} tone="green" />
        <StatCard label="ETA (estimate)" value={activeTrip && etaMinutes != null ? `~${etaMinutes} min` : '—'} hint="Historical duration + distance left" icon={<Gauge size={19} />} tone="violet" />
        <StatCard label="Route deviation" value={activeTrip ? `${currentDeviation} m` : '—'} hint={`Threshold ${threshold} m`} icon={<AlertTriangle size={19} />} tone={!activeTrip ? 'blue' : anomaly ? 'red' : 'amber'} />
      </div>

      <Card
        title="Live Fleet Map"
        subtitle={activeTrip
          ? `${route?.name ?? 'Route'} · Bus ${busOfTrip(data, activeTrip)?.number ?? '—'} · Driver ${driverOfTrip(data, activeTrip)?.full_name ?? '—'}`
          : 'Planned routes, bus position and GPS trail'}
        actions={
          <>
            {activeTrips.length > 1 && (
              <Segmented
                value={activeTrip?.id ?? ''}
                onChange={focusTrip}
                options={activeTrips.map(t => ({ value: t.id, label: busOfTrip(data, t)?.number ?? 'Trip' }))}
              />
            )}
            {anomaly ? <Badge tone="red" dot>Anomaly detected</Badge>
              : activeTrip ? <Badge tone="green" dot>On route</Badge>
                : <Badge tone="slate">No active trip</Badge>}
          </>
        }
      >
        <LiveMap
          stops={route?.stops ?? data.routes[0]?.stops ?? []}
          position={currentPosition}
          anomaly={anomaly}
          updatedAt={activeTrip ? lastPingAt : null}
          routes={data.routes.filter(r => r.id !== (route?.id ?? data.routes[0]?.id)).map(r => ({ id: r.id, name: r.name, stops: r.stops }))}
          height={430}
          emptyTitle="No routes to show"
          emptyText="Create a route and add stops, then schedule a trip to see the bus here."
        />
        {activeTrip && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{trail.length} GPS point{trail.length === 1 ? '' : 's'} recorded for this trip</span>
            {trail.length > 0 && <><span className="text-slate-300 dark:text-slate-600">·</span><span>latest ping {dateTime(trail[trail.length - 1].recorded_at)}</span></>}
            {trail.length === 0 && <span className="text-amber-600 dark:text-amber-300">· awaiting the driver's first phone GPS ping</span>}
          </p>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Trip Control" subtitle="Trips are started from the assigned driver console">
          {activeTrip ? (
            <>
              <div className="space-y-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="green" dot>Active</Badge>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Started {dateTime(activeTrip.started_at)}</span>
                </div>
                <dl className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['Bus', busOfTrip(data, activeTrip)?.number ?? '—'],
                    ['Driver', driverOfTrip(data, activeTrip)?.full_name ?? '—'],
                    ['Route', route?.name ?? '—'],
                    ['ETA (estimate)', etaMinutes != null ? `~${etaMinutes} min` : 'Calculating'],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950/50">
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                      <dd className="mt-1 truncate font-semibold text-navy-900 dark:text-white">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="danger" onClick={() => setConfirmEnd(true)}><Square size={14} /> End trip</Button>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                An administrator can end an active trip here. The assigned driver normally ends it from the driver console when the route is finished.
              </p>
            </>
          ) : (
            <EmptyState
              icon={<Radio size={20} />}
              title="No active trip"
              description="An authenticated driver starts their assigned trip from the driver console. Scheduled trips waiting for departure are listed below."
            />
          )}
        </Card>

        <Card title="Smart Route Anomaly Detection" subtitle="Configurable per-route deviation threshold">
          {route ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="fleet-threshold" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Alert threshold (metres)
                </label>
                <div className="flex flex-wrap items-start gap-2">
                  <Input
                    id="fleet-threshold"
                    type="number"
                    min={MIN_THRESHOLD}
                    max={MAX_THRESHOLD}
                    step={10}
                    value={draft}
                    aria-invalid={showThresholdError}
                    onChange={e => setDraft(e.target.value)}
                    className="w-36 tabular"
                  />
                  <Button size="md" disabled={!thresholdDirty || savingThreshold} onClick={() => void saveThreshold()}>
                    {savingThreshold ? 'Saving…' : <><Save size={15} /> Save</>}
                  </Button>
                  <Button size="md" variant="secondary" disabled={savingThreshold || draft === '200'} onClick={() => setDraft('200')}>
                    <RotateCcw size={14} /> Default 200 m
                  </Button>
                </div>
                {showThresholdError ? (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-300">Enter a threshold between {MIN_THRESHOLD} and {MAX_THRESHOLD} metres.</p>
                ) : thresholdDirty ? (
                  <p className="mt-2 text-xs text-amber-600 dark:text-amber-300">Unsaved change — press Save to apply it to {route.name}.</p>
                ) : (
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    Currently {route.deviation_threshold_m} m for {route.name}. Changes apply to new GPS pings on this route.
                  </p>
                )}
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Each GPS ping's distance from the planned route is measured against every route segment. Drifting past this threshold
                logs a route-deviation incident and notifies administrators automatically.
              </p>
              {anomaly && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>Bus {busOfTrip(data, activeTrip!)?.number ?? ''} is {currentDeviation} m off-route — the anomaly alert threshold of {threshold} m is exceeded.</span>
                </div>
              )}
              {activeTrip && !anomaly && currentDeviation > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Check size={14} className="text-emerald-500" /> Current deviation {currentDeviation} m is within the {threshold} m threshold.
                </p>
              )}
            </div>
          ) : (
            <EmptyState title="No active route selected" description="Start or focus an active trip to tune that route's deviation threshold." />
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Upcoming Scheduled Trips" subtitle="Next departures waiting for their driver">
          {!upcoming.length ? (
            <EmptyState icon={<CalendarClock size={20} />} title="No scheduled trips" description="Schedule a trip from the Trips page to see upcoming departures here." />
          ) : (
            <div className="space-y-2">
              {upcoming.map(t => (
                <div key={t.id} className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-white/[0.07]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-300"><Clock size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-navy-900 dark:text-white">{routeOfTrip(data, t)?.name ?? 'Route'} <span className="font-normal text-slate-400">· {busOfTrip(data, t)?.number ?? 'Bus'}</span></p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{dateTime(t.scheduled_at)} · {driverOfTrip(data, t)?.full_name ?? 'Driver'}</p>
                  </div>
                  <Badge tone="amber">Scheduled</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Recent GPS Pings" subtitle="Latest location updates with route deviation">
          {!trail.length ? (
            <EmptyState title="No GPS data" description="Start a trip and share phone GPS from the driver console to generate location updates." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[10px] uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                    <th className="py-2 pr-3 font-bold">Time</th>
                    <th className="py-2 pr-3 font-bold">Latitude</th>
                    <th className="py-2 pr-3 font-bold">Longitude</th>
                    <th className="py-2 font-bold">Deviation</th>
                  </tr>
                </thead>
                <tbody>
                  {trail.slice(-10).reverse().map(l => (
                    <tr key={l.id} className="border-b border-slate-100 last:border-0 dark:border-white/[0.05]">
                      <td className="whitespace-nowrap py-2 pr-3 text-slate-600 dark:text-slate-300">{time(l.recorded_at)}</td>
                      <td className="py-2 pr-3 font-mono tabular">{l.lat.toFixed(5)}</td>
                      <td className="py-2 pr-3 font-mono tabular">{l.lng.toFixed(5)}</td>
                      <td className="py-2"><Badge tone={l.deviation_m > threshold ? 'red' : 'green'}>{l.deviation_m} m</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={confirmEnd}
        title="End this trip?"
        description="Live tracking stops for this vehicle, the trip is marked completed and parents are no longer shown a live journey. This cannot be undone."
        confirmLabel="End trip"
        busy={ending}
        onConfirm={() => void handleEnd()}
        onClose={() => setConfirmEnd(false)}
      />
    </div>
  );
}
