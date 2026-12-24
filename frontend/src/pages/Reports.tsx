import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Flag, Route as RouteIcon, ShieldAlert, Timer } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  AppBanner, Button, Card, EmptyState, Select, StatCard, chartTooltip, dateTime,
} from '../components/ui';
import { busOfTrip, driverOfTrip, durationMinutes, routeOfTrip, tripBoardCount } from '../lib/selectors';
import { distanceMetres } from '../lib/geo';
import type { TripLocation } from '../types';

function trailDistanceKm(points: TripLocation[] | undefined): number | null {
  if (!points || points.length < 2) return null;
  let metres = 0;
  for (let i = 1; i < points.length; i += 1) metres += distanceMetres(points[i - 1], points[i]);
  return metres / 1000;
}

export default function Reports() {
  const { data, dark } = useApp();
  const [routeFilter, setRouteFilter] = useState('all');

  const completed = useMemo(() => data.trips.filter(t => t.status === 'completed'), [data.trips]);

  const pointsByTrip = useMemo(() => {
    const map = new Map<string, TripLocation[]>();
    for (const l of data.locations) {
      const list = map.get(l.trip_id);
      if (list) list.push(l);
      else map.set(l.trip_id, [l]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());
    }
    return map;
  }, [data.locations]);

  const rows = useMemo(() => completed
    .filter(t => routeFilter === 'all' || t.route_id === routeFilter)
    .map(t => {
      const points = pointsByTrip.get(t.id);
      const gpsKm = trailDistanceKm(points);
      return {
        id: t.id,
        date: dateTime(t.started_at),
        route: routeOfTrip(data, t)?.name ?? '—',
        bus: busOfTrip(data, t)?.number ?? '—',
        driver: driverOfTrip(data, t)?.full_name ?? '—',
        boarded: tripBoardCount(data, t.id),
        duration: durationMinutes(t),
        pings: points?.length ?? 0,
        gpsKm,
        incidents: data.incidents.filter(i => i.trip_id === t.id).length,
      };
    }), [completed, routeFilter, pointsByTrip, data]);

  const durations = rows.map(r => r.duration).filter((d): d is number => d !== null && d > 0);
  const avgDuration = durations.length
    ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : null;
  const totalIncidents = rows.reduce((a, r) => a + r.incidents, 0);
  const avgIncidents = rows.length ? Math.round((totalIncidents / rows.length) * 100) / 100 : 0;
  const trackedRows = rows.filter(r => r.gpsKm !== null);
  const totalKm = trackedRows.reduce((a, r) => a + (r.gpsKm ?? 0), 0);
  const chart = rows.slice(0, 10).reverse().map((r, i) => ({
    name: `Trip ${i + 1}`,
    minutes: r.duration ?? 0,
    boarded: r.boarded,
  }));
  const tooltip = chartTooltip(dark);
  const routeOptions = data.routes.filter(r => completed.some(t => t.route_id === r.id));

  const download = () => {
    const header = ['Date', 'Route', 'Bus', 'Driver', 'Boarded', 'Duration (min)', 'GPS distance (km)', 'GPS pings', 'Incidents'];
    const csv = [
      header,
      ...rows.map(r => [
        r.date, r.route, r.bus, r.driver, r.boarded,
        r.duration ?? '', r.gpsKm !== null ? r.gpsKm.toFixed(3) : '', r.pings, r.incidents,
      ]),
    ]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `saferoute-trip-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5">
      <AppBanner
        eyebrow="Reports & analytics"
        title="See how every route actually performs."
        description="Trip durations, boarding counts, incidents and recorded GPS trail distance — computed from completed trips, with one-click CSV export."
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Completed trips" value={rows.length} hint={routeFilter === 'all' ? 'All routes' : 'Filtered route'} icon={<Flag size={19} />} tone="blue" />
        <StatCard label="Average duration" value={avgDuration !== null ? `${avgDuration} min` : '—'} hint={durations.length ? `Across ${durations.length} timed trip${durations.length === 1 ? '' : 's'}` : 'No timed trips yet'} icon={<Timer size={19} />} tone="violet" />
        <StatCard label="Incidents / trip" value={avgIncidents} hint={`${totalIncidents} incident${totalIncidents === 1 ? '' : 's'} linked to these trips`} icon={<ShieldAlert size={19} />} tone={avgIncidents > 0 ? 'amber' : 'green'} />
        <StatCard label="GPS trail distance" value={trackedRows.length ? `${totalKm.toFixed(2)} km` : '—'} hint={trackedRows.length ? `From ${trackedRows.reduce((a, r) => a + r.pings, 0)} recorded pings` : 'No trip has 2+ GPS pings yet'} icon={<RouteIcon size={19} />} tone="green" />
      </div>

      <Card title="Performance Analytics" subtitle="Duration and students boarded for the latest completed trips">
        {!chart.length ? (
          <EmptyState title="No completed trips yet" description="Complete a trip to generate historical performance data." />
        ) : (
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={chart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff1a' : '#0f172a12'} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis width={40} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip {...tooltip} cursor={{ fill: dark ? 'rgba(255,255,255,.04)' : 'rgba(37,99,235,.05)' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="minutes" name="Duration (min)" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={34} />
              <Bar dataKey="boarded" name="Students boarded" fill="#06b6d4" radius={[6, 6, 0, 0]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card
        title="Historical Trip Reports"
        subtitle={`${rows.length} completed trip${rows.length === 1 ? '' : 's'} · newest first`}
        actions={
          <>
            <Select
              aria-label="Filter by route"
              className="h-8 w-auto rounded-lg py-0 pl-2.5 pr-7 text-xs"
              value={routeFilter}
              onChange={e => setRouteFilter(e.target.value)}
            >
              <option value="all">All routes</option>
              {routeOptions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Button size="sm" disabled={!rows.length} onClick={download}><Download size={14} /> Export CSV</Button>
          </>
        }
      >
        {!rows.length ? (
          <EmptyState
            title={completed.length ? 'No completed trips for this route' : 'No trip history'}
            description={completed.length ? 'Choose another route or view all routes.' : 'Completed trips will be listed here with duration, GPS distance and incident counts.'}
            action={completed.length && routeFilter !== 'all' ? <Button size="sm" variant="secondary" onClick={() => setRouteFilter('all')}>Show all routes</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                  {['Date', 'Route', 'Bus', 'Driver', 'Boarded', 'Duration', 'GPS distance', 'Incidents'].map(h => (
                    <th key={h} className={`py-2.5 pr-3 ${h === 'Boarded' || h === 'Duration' || h === 'Incidents' ? 'text-right' : ''}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 dark:border-white/[0.05] dark:hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-600 dark:text-slate-300">{r.date}</td>
                    <td className="pr-3 font-semibold text-navy-900 dark:text-white">{r.route}</td>
                    <td className="pr-3 text-slate-600 dark:text-slate-300">{r.bus}</td>
                    <td className="pr-3 text-slate-600 dark:text-slate-300">{r.driver}</td>
                    <td className="pr-3 text-right tabular">{r.boarded}</td>
                    <td className="pr-3 text-right tabular">{r.duration !== null ? `${r.duration} min` : '—'}</td>
                    <td className="pr-3 text-right text-xs tabular text-slate-600 dark:text-slate-300">
                      {r.gpsKm !== null ? `${r.gpsKm.toFixed(2)} km` : '—'}
                      {r.pings > 0 && <span className="ml-1 text-[10px] text-slate-400">({r.pings})</span>}
                    </td>
                    <td className="text-right">
                      <span className={r.incidents > 0 ? 'font-bold text-rose-600 dark:text-rose-300' : 'text-slate-400'}>{r.incidents}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          GPS distance is the straight-line sum between consecutive recorded pings on the trip — an approximation of distance travelled, not road-network routing.
          Parentheses show how many pings were recorded.
        </p>
      </Card>
    </div>
  );
}
