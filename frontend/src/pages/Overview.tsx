import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowRight, Bell, Bus, CalendarClock, GraduationCap, Map as MapIcon, ShieldAlert, Sparkles, UserCog, Users,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { PageId } from '../components/Layout';
import {
  AppBanner, Badge, Button, Card, EmptyState, PriorityBadge, StatCard, StudentBadge, TripBadge,
  chartTooltip, dateTime, time,
} from '../components/ui';
import LiveMap from '../components/LiveMap';
import { busOfTrip, completedTripDurations, driverOfTrip, routeOfTrip } from '../lib/selectors';

export default function Overview({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const { data, session, dark, activeTrip, activeTrips, currentPosition, currentDeviation, etaMinutes, lastPingAt } = useApp();
  const profile = data.profiles.find(p => p.id === session?.userId);
  const firstName = (profile?.full_name ?? session?.email ?? 'there').split(/\s+/)[0];
  const hour = new Date().getHours();
  const partOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  const route = activeTrip ? routeOfTrip(data, activeTrip) : undefined;
  const threshold = route?.deviation_threshold_m ?? 200;
  const anomaly = Boolean(activeTrip) && currentDeviation > threshold;
  const durations = completedTripDurations(data);
  const trend = durations.slice(0, 8).reverse().map((m, i) => ({ trip: `T${i + 1}`, minutes: m }));
  const incidentByCategory = Object.entries(
    data.incidents.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.category]: (acc[i.category] ?? 0) + 1 }), {}),
  ).map(([category, count]) => ({ category, count }));
  const openIncidents = data.incidents.filter(i => !i.reviewed);
  const scheduled = data.trips
    .filter(t => t.status === 'scheduled')
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  const onboard = activeTrip
    ? data.studentStatuses.filter(s => s.trip_id === activeTrip.id && s.status === 'on_board').length : 0;
  const parentCount = data.profiles.filter(p => p.role === 'parent').length;
  const completedCount = data.trips.filter(t => t.status === 'completed').length;
  const tooltip = chartTooltip(dark);

  return (
    <div className="space-y-6">
      <AppBanner
        eyebrow="Operations overview"
        title={`Good ${partOfDay}, ${firstName}.`}
        description="Here is what is happening across your fleet, students and safety alerts right now."
      />

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: 'Schedule trip', hint: `${scheduled.length} scheduled`, page: 'trips' as PageId, icon: <CalendarClock size={18} />, shell: 'from-blue-500 to-indigo-600' },
          { label: 'Open live fleet', hint: activeTrips.length ? `${activeTrips.length} active now` : 'No active trips', page: 'fleet' as PageId, icon: <MapIcon size={18} />, shell: 'from-emerald-500 to-teal-600' },
          { label: 'Review incidents', hint: openIncidents.length ? `${openIncidents.length} pending` : 'All reviewed', page: 'incidents' as PageId, icon: <ShieldAlert size={18} />, shell: 'from-rose-500 to-red-600' },
          { label: 'Send notification', hint: 'Reach parents & drivers', page: 'notifications' as PageId, icon: <Bell size={18} />, shell: 'from-violet-500 to-purple-600' },
        ].map(a => (
          <button key={a.label} type="button" onClick={() => onNavigate(a.page)}
            className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-soft dark:border-white/[0.07] dark:bg-navy-900/80 dark:hover:border-blue-400/30 sm:p-4">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${a.shell} text-white shadow-md`}>{a.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-navy-900 dark:text-white">{a.label}</span>
              <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">{a.hint}</span>
            </span>
            <ArrowRight size={15} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-slate-600" />
          </button>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total buses" value={data.buses.length} hint={`${activeTrips.length} active · ${scheduled.length} scheduled trip${scheduled.length === 1 ? '' : 's'}`} icon={<Bus size={19} />} tone="blue" />
        <StatCard label="Drivers" value={data.drivers.length} hint={`${data.drivers.length} registered driver${data.drivers.length === 1 ? '' : 's'}`} icon={<UserCog size={19} />} tone="green" />
        <StatCard label="Students" value={data.students.length} hint={activeTrip ? `${onboard} on board right now` : `${completedCount} completed trip${completedCount === 1 ? '' : 's'}`} icon={<GraduationCap size={19} />} tone="violet" />
        <StatCard label="Parents" value={parentCount} hint="Registered parent accounts" icon={<Users size={19} />} tone="blue" />
        <StatCard label="Open incidents" value={openIncidents.length} hint={openIncidents.length ? 'Waiting for admin review' : 'All reviewed — all clear'} icon={<ShieldAlert size={19} />} tone={openIncidents.length ? 'red' : 'green'} />
      </div>

      {/* Map + triage */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card
          title="Live Fleet Tracking"
          subtitle={route ? `Active route · ${route.name}` : 'Real-time bus location on the planned route'}
          className="xl:col-span-2"
          actions={activeTrip
            ? <><Badge tone="green" dot>Live GPS</Badge>{activeTrips.length > 1 && <Badge tone="blue">{activeTrips.length} active trips</Badge>}</>
            : <Badge tone="slate">No active trip</Badge>}
        >
          <LiveMap
            stops={route?.stops ?? data.routes[0]?.stops ?? []}
            position={currentPosition}
            anomaly={anomaly}
            updatedAt={activeTrip ? lastPingAt : null}
            routes={data.routes.filter(r => r.id !== (route?.id ?? data.routes[0]?.id)).map(r => ({ id: r.id, name: r.name, stops: r.stops }))}
            height={350}
          />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Bus', activeTrip ? busOfTrip(data, activeTrip)?.number ?? '—' : '—'],
              ['Driver', activeTrip ? driverOfTrip(data, activeTrip)?.full_name ?? '—' : '—'],
              ['ETA (estimate)', activeTrip && etaMinutes != null ? `~${etaMinutes} min` : '—'],
              ['Off-route', activeTrip ? `${currentDeviation} m / ${threshold} m` : '—'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/[0.05] dark:bg-navy-950/50">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k}</p>
                <p className={`mt-1 truncate text-sm font-bold ${k === 'Off-route' && anomaly ? 'text-rose-600 dark:text-rose-300' : 'text-navy-900 dark:text-white'}`}>{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            ETA is an estimate based on route distance and historical trip durations — not an exact arrival time.
            {activeTrip && lastPingAt ? ` Latest GPS ping ${time(lastPingAt)}.` : activeTrip ? ' Waiting for the first GPS ping.' : ''}
          </p>
        </Card>

        <div className="space-y-5">
          <Card
            title="AI Incident Triage"
            subtitle="Latest reports & suggested priority"
            actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('incidents')}>View all <ArrowRight size={13} /></Button>}
          >
            {!data.incidents.length ? (
              <EmptyState icon={<Sparkles size={20} />} title="No incidents reported" description="When drivers or parents file a report, the Edge Function suggests a category, priority and summary here." />
            ) : (
              <div className="max-h-[300px] space-y-2.5 overflow-y-auto pr-1 scrollbar-thin">
                {data.incidents.slice(0, 6).map(i => (
                  <button key={i.id} type="button" onClick={() => onNavigate('incidents')}
                    className="block w-full rounded-xl border border-slate-200/80 p-3 text-left transition hover:border-brand-300 hover:bg-slate-50/60 dark:border-white/[0.07] dark:hover:border-blue-400/30 dark:hover:bg-white/[0.03]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-navy-900 dark:text-white">{i.category}</span>
                      <PriorityBadge p={i.priority} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{i.summary ?? i.description}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                      <span className="truncate">{dateTime(i.created_at)} · {i.ai_source === 'llm' ? 'LLM classified' : 'Rule-based triage'}</span>
                      {i.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber">Pending</Badge>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card
            title="Upcoming Trips"
            subtitle="Scheduled departures"
            actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('trips')}>Manage <ArrowRight size={13} /></Button>}
          >
            {!scheduled.length ? (
              <EmptyState icon={<CalendarClock size={20} />} title="Nothing scheduled"
                description="No future trips are on the calendar yet."
                action={<Button size="sm" onClick={() => onNavigate('trips')}>Schedule a trip</Button>} />
            ) : (
              <div className="space-y-2">
                {scheduled.slice(0, 4).map(t => (
                  <div key={t.id} className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3 dark:border-white/[0.07]">
                    <div className="grid h-10 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-blue-200">
                      <span className="text-[10px] font-bold uppercase leading-none tracking-wider">{new Date(t.scheduled_at).toLocaleDateString([], { month: 'short' })}</span>
                      <span className="font-display mt-0.5 text-sm font-extrabold leading-none">{new Date(t.scheduled_at).getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-navy-900 dark:text-white">{routeOfTrip(data, t)?.name ?? 'Route'}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {time(t.scheduled_at)} · {busOfTrip(data, t)?.number ?? 'Bus'} · {driverOfTrip(data, t)?.full_name ?? 'Driver'}
                      </p>
                    </div>
                    <TripBadge s={t.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card title="Historical Trip Duration" subtitle="Completed trips in minutes (used for predictive ETA)">
          {!trend.length ? <EmptyState title="No completed trips" description="Complete a trip to see performance analytics." />
            : <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="dur" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff1a' : '#0f172a12'} vertical={false} />
                <XAxis dataKey="trip" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis width={40} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip {...tooltip} />
                <Area type="monotone" dataKey="minutes" name="Minutes" stroke="#2563eb" strokeWidth={2.5} fill="url(#dur)" activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>}
        </Card>
        <Card title="Incidents by Category" subtitle="Safety trends across the fleet">
          {!incidentByCategory.length ? <EmptyState title="No incident data" description="Incident distribution will appear once reports are filed." />
            : <ResponsiveContainer width="100%" height={240}>
              <BarChart data={incidentByCategory} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff1a' : '#0f172a12'} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip {...tooltip} cursor={{ fill: dark ? 'rgba(255,255,255,.04)' : 'rgba(37,99,235,.05)' }} />
                <Bar dataKey="count" name="Incidents" fill="#3b82f6" radius={[0, 6, 6, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>}
        </Card>
      </div>

      {/* Active route roster */}
      <Card
        title="Active Route & Student Status"
        subtitle={route && activeTrip ? `${route.name} · ${onboard} on board` : 'No trip is currently active'}
        actions={<Button size="sm" variant="secondary" onClick={() => onNavigate('fleet')}>Open live fleet <ArrowRight size={13} /></Button>}
      >
        {!route || !activeTrip ? (
          <EmptyState title="No active trip" description="Start a trip from the Driver console to see live student check-ins grouped by stop here." />
        ) : !route.stops.length ? (
          <EmptyState title="This route has no stops" description="Add stops to the route so students can be linked and checked in." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {route.stops.map((s, i) => {
              const atStop = data.students.filter(st => st.stop_id === s.id);
              const last = i === route.stops.length - 1;
              return (
                <div key={s.id} className="rounded-xl border border-slate-200/80 p-3.5 dark:border-white/[0.07]">
                  <div className="flex items-center gap-2.5">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white shadow-sm ${last ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-gradient-to-br from-brand-500 to-indigo-600'}`}>{s.seq}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-navy-900 dark:text-white">{s.name}</p>
                      <p className="text-[10px] text-slate-400">{last ? 'Final stop · ' : ''}{s.lat.toFixed(4)}, {s.lng.toFixed(4)}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {atStop.length ? atStop.map(st => {
                      const status = data.studentStatuses.find(x => x.trip_id === activeTrip.id && x.student_id === st.id)?.status;
                      return (
                        <div key={st.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-700 dark:text-slate-200">{st.full_name}</span>
                          <StudentBadge s={status} />
                        </div>
                      );
                    }) : <span className="text-[11px] text-slate-400">No assigned students</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
