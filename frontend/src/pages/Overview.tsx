import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Bus, Clock, GraduationCap, ShieldAlert, UserCog, Users } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, Card, EmptyState, PriorityBadge, StatCard, StudentBadge, dateTime } from '../components/ui';
import LiveMap from '../components/LiveMap';
import { completedTripDurations, driverOfTrip, busOfTrip, routeOfTrip, tripBoardCount } from '../lib/selectors';

export default function Overview() {
  const { data, activeTrip, currentPosition, currentDeviation, etaMinutes } = useApp();
  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;
  const durations = completedTripDurations(data);
  const trend = durations.slice(0, 8).reverse().map((m, i) => ({ trip: `T${i + 1}`, minutes: m }));
  const incidentByCategory = Object.entries(
    data.incidents.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.category]: (acc[i.category] ?? 0) + 1 }), {}),
  ).map(([category, count]) => ({ category, count }));
  const openIncidents = data.incidents.filter(i => !i.reviewed);
  const onboard = activeTrip
    ? data.studentStatuses.filter(s => s.trip_id === activeTrip.id && s.status === 'on_board').length : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard label="Total buses" value={data.buses.length} hint={`${data.trips.filter(t => t.status === 'active').length} active trip(s)`} icon={<Bus size={19} />} />
        <StatCard label="Drivers" value={data.drivers.length + data.sampleDrivers.length} hint={`${data.drivers.length} account-linked · ${data.sampleDrivers.length} SAMPLE`} icon={<UserCog size={19} />} tone="green" />
        <StatCard label="Students" value={data.students.length + data.sampleStudents.length} hint={`${onboard} on active trip · ${data.sampleStudents.length} SAMPLE`} icon={<GraduationCap size={19} />} tone="blue" />
        <StatCard label="Parents" value={data.profiles.filter(p => p.role === 'parent').length + data.sampleParents.length} hint={`${data.sampleParents.length} SAMPLE`} icon={<Users size={19} />} tone="blue" />
        <StatCard label="Open incidents" value={openIncidents.length} hint={openIncidents.length ? 'Needs admin review' : 'All clear'} icon={<ShieldAlert size={19} />} tone={openIncidents.length ? 'red' : 'amber'} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Card title="Live Fleet Tracking" subtitle="Real-time bus location on planned route" className="xl:col-span-2"
          actions={activeTrip ? <Badge tone="green">● Trip active</Badge> : <Badge tone="slate">No active trip</Badge>}>
          <LiveMap
            stops={route?.stops ?? data.routes[0]?.stops ?? []}
            position={currentPosition}
            anomaly={currentDeviation > (route?.deviation_threshold_m ?? 200)}
            routes={data.routes.map((r, i) => ({ id: r.id, name: r.name, stops: r.stops, color: i === 0 ? undefined : '#94a3b8' }))}
          />
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ['Bus', activeTrip ? busOfTrip(data, activeTrip)?.number ?? '—' : '—'],
              ['Driver', activeTrip ? driverOfTrip(data, activeTrip)?.full_name ?? '—' : '—'],
              ['ETA (estimate)', activeTrip && etaMinutes != null ? `~${etaMinutes} min` : '—'],
              ['Off-route', `${currentDeviation} m / ${route?.deviation_threshold_m ?? 200} m`],
            ].map(([k, v]) => <div key={k} className="rounded-xl bg-slate-50 dark:bg-navy-950/60 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">{k}</p>
              <p className="font-semibold mt-1 truncate">{v}</p>
            </div>)}
          </div>
          <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">ETA is an estimate based on route distance and historical trip durations — not an exact arrival time.</p>
        </Card>

        <div className="space-y-5">
          <Card title="AI Incident Triage" subtitle="Reported incidents & suggested priority" actions={<Badge tone="amber">AI-assisted</Badge>}>
            {!data.incidents.length ? <EmptyState title="No incidents" description="Reported incidents will appear here with automatic classification." />
              : <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {data.incidents.slice(0, 6).map(i => (
                  <div key={i.id} className="rounded-xl border border-slate-200/80 dark:border-navy-700 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{i.category}</span>
                      <PriorityBadge p={i.priority} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">{i.summary ?? i.description}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{dateTime(i.created_at)} · {i.ai_source === 'llm' ? 'LLM classified' : 'Rule-based triage'}</span>
                      {i.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Pending</Badge>}
                    </div>
                  </div>
                ))}
              </div>}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card title="Historical Trip Duration" subtitle="Completed trips in minutes (used for predictive ETA)">
          {!trend.length ? <EmptyState title="No completed trips" description="Complete a trip to see performance analytics." />
            : <ResponsiveContainer width="100%" height={230}>
              <AreaChart data={trend}>
                <defs><linearGradient id="dur" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} /><stop offset="95%" stopColor="#2563eb" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis dataKey="trip" tick={{ fontSize: 11 }} /><YAxis width={32} tick={{ fontSize: 11 }} />
                <Tooltip /><Area type="monotone" dataKey="minutes" name="Minutes" stroke="#2563eb" strokeWidth={2.5} fill="url(#dur)" />
              </AreaChart>
            </ResponsiveContainer>}
        </Card>
        <Card title="Incidents by Category" subtitle="Safety trends across the fleet">
          {!incidentByCategory.length ? <EmptyState title="No incident data" description="Incident distribution will appear once reports are filed." />
            : <ResponsiveContainer width="100%" height={230}>
              <BarChart data={incidentByCategory} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip /><Bar dataKey="count" name="Incidents" fill="#3b82f6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>}
        </Card>
      </div>

      <Card title="Active Route & Student Status" subtitle={route?.name ?? 'No active route'}>
        {!route || !activeTrip ? <EmptyState title="No active trip" description="Start a trip from the Driver app preview to see live student check-ins." />
          : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {route.stops.map(s => {
              const atStop = data.students.filter(st => st.stop_id === s.id);
              return <div key={s.id} className="rounded-xl border border-slate-200 dark:border-navy-700 p-3">
                <p className="text-xs font-semibold">{s.seq}. {s.name}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</p>
                <div className="mt-2 space-y-1.5">
                  {atStop.length ? atStop.map(st => {
                    const status = data.studentStatuses.find(x => x.trip_id === activeTrip.id && x.student_id === st.id)?.status;
                    return <div key={st.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate">{st.full_name}</span><StudentBadge s={status} />
                    </div>;
                  }) : <span className="text-[11px] text-slate-400">No assigned students</span>}
                </div>
              </div>;
            })}
          </div>}
      </Card>
    </div>
  );
}
