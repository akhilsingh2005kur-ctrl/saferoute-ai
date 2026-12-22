import { AlertTriangle, Gauge, Navigation, Radio } from 'lucide-react';
import { useApp } from '../store/AppContext';
import LiveMap from '../components/LiveMap';
import { Badge, Button, Card, EmptyState, Input, StatCard, dateTime } from '../components/ui';
import { busOfTrip, driverOfTrip, routeOfTrip } from '../lib/selectors';

export default function Fleet() {
  const { data, activeTrip, currentPosition, currentDeviation, etaMinutes, endTrip, saveRoute } = useApp();
  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;
  const threshold = route?.deviation_threshold_m ?? 200;
  const anomaly = activeTrip ? currentDeviation > threshold : false;
  const trail = data.locations.filter(l => l.trip_id === activeTrip?.id).sort((a, b) =>
    new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Fleet size" value={data.buses.length} icon={<Navigation size={19} />} />
        <StatCard label="Active trips" value={data.trips.filter(t => t.status === 'active').length} icon={<Radio size={19} />} tone="green" />
        <StatCard label="ETA (estimate)" value={activeTrip && etaMinutes != null ? `~${etaMinutes} min` : '—'} hint="Historical + distance" icon={<Gauge size={19} />} tone="blue" />
        <StatCard label="Route deviation" value={`${currentDeviation} m`} hint={`Threshold ${threshold} m`} icon={<AlertTriangle size={19} />} tone={anomaly ? 'red' : 'amber'} />
      </div>

      <Card title="Live Fleet Map" subtitle="Planned routes, bus position and GPS trail"
        actions={anomaly ? <Badge tone="red">Anomaly detected</Badge> : <Badge tone="green">On route</Badge>}>
        <LiveMap
          stops={route?.stops ?? data.routes[0]?.stops ?? []}
          position={currentPosition}
          anomaly={anomaly}
          routes={data.routes.map((r, i) => ({ id: r.id, name: r.name, stops: r.stops, color: i === 0 ? undefined : '#94a3b8' }))}
          height={430}
        />
        {activeTrip && trail.length > 1 && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{trail.length} GPS points recorded for this trip · latest ping {dateTime(trail[trail.length - 1].recorded_at)}</p>
        )}
      </Card>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Trip Control" subtitle="Trips are started from the assigned driver account">
          {activeTrip ? (
            <>
              <div className="space-y-2 text-sm mb-4">
                <p><span className="text-slate-500">Bus:</span> <strong>{busOfTrip(data, activeTrip)?.number}</strong> · <span className="text-slate-500">Driver:</span> <strong>{driverOfTrip(data, activeTrip)?.full_name}</strong></p>
                <p><span className="text-slate-500">Route:</span> <strong>{route?.name}</strong> · <span className="text-slate-500">Started:</span> {dateTime(activeTrip.started_at)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" onClick={() => void endTrip(activeTrip.id)}>End trip</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-500 dark:text-slate-400">No active trip. An authenticated driver starts trips from the driver app.</p>
            </>
          )}
        </Card>

        <Card title="Smart Route Anomaly Detection" subtitle="Configurable per-route deviation threshold">
          {route ? (
            <div className="space-y-4">
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium mb-1.5">Alert threshold (metres)</label>
                  <Input type="number" min={50} max={2000} value={threshold}
                    onChange={e => void saveRoute({ id: route.id, name: route.name, average_duration_min: route.average_duration_min, deviation_threshold_m: Math.min(2000, Math.max(50, Number(e.target.value) || 50)) })} />
                </div>
                <Button size="sm" variant="secondary" onClick={() => void saveRoute({ id: route.id, name: route.name, average_duration_min: route.average_duration_min, deviation_threshold_m: 200 })}>Reset 200m</Button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Current GPS position is compared against every segment of the planned route using point-to-segment distance. Exceeding the threshold logs an incident in PostgreSQL and notifies administrators.
              </p>
              {anomaly && <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-800 dark:text-rose-200 flex gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" /> Bus is {currentDeviation} m off-route — anomaly alert triggered.
              </div>}
            </div>
          ) : <EmptyState title="No route" description="Create a route first." />}
        </Card>
      </div>

      <Card title="Recent GPS Pings" subtitle="Latest location updates with route deviation">
        {!trail.length ? <EmptyState title="No GPS data" description="Start a trip to generate location updates." />
          : <div className="overflow-x-auto"><table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-navy-700">
              <th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Latitude</th><th className="py-2 pr-3">Longitude</th><th className="py-2">Deviation</th>
            </tr></thead>
            <tbody>{trail.slice(-8).reverse().map(l => <tr key={l.id} className="border-b border-slate-100 dark:border-navy-800/60">
              <td className="py-2 pr-3">{dateTime(l.recorded_at)}</td>
              <td className="py-2 pr-3 font-mono">{l.lat.toFixed(5)}</td>
              <td className="py-2 pr-3 font-mono">{l.lng.toFixed(5)}</td>
              <td className="py-2"><Badge tone={l.deviation_m > threshold ? 'red' : 'green'}>{l.deviation_m} m</Badge></td>
            </tr>)}</tbody>
          </table></div>}
      </Card>
    </div>
  );
}
