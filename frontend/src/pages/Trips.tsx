import { useMemo, useState } from 'react';
import { CalendarClock, Clock, Plus, Search, Square } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  AppBanner, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Segmented, Select,
  TripBadge, dateTime,
} from '../components/ui';
import { busOfTrip, driverOfTrip, durationMinutes, routeOfTrip, tripBoardCount } from '../lib/selectors';
import type { Trip, TripStatus } from '../types';

type Filter = 'all' | TripStatus;

function defaultDeparture(): string {
  const d = new Date(Date.now() + 5 * 60_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function Trips() {
  const { data, endTrip, scheduleTrip } = useApp();
  const [statusFilter, setStatusFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [tripToEnd, setTripToEnd] = useState<Trip | null>(null);
  const [ending, setEnding] = useState(false);

  const activeRoutes = useMemo(() => data.routes.filter(r => r.active), [data.routes]);
  const makeDefaults = () => ({
    routeId: activeRoutes[0]?.id ?? '',
    busId: data.buses[0]?.id ?? '',
    driverId: data.drivers[0]?.id ?? '',
    scheduledAt: defaultDeparture(),
  });
  const [assignment, setAssignment] = useState(makeDefaults);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: data.trips.length, active: 0, scheduled: 0, completed: 0, cancelled: 0 };
    for (const t of data.trips) c[t.status] += 1;
    return c;
  }, [data.trips]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.trips.filter(t => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return [busOfTrip(data, t)?.number, driverOfTrip(data, t)?.full_name, routeOfTrip(data, t)?.name]
        .some(v => v?.toLowerCase().includes(q));
    });
  }, [data, statusFilter, query]);

  const openSchedule = () => {
    setAssignment(makeDefaults());
    setScheduleError('');
    setScheduleOpen(true);
  };

  const submitSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assignment.routeId || !assignment.busId || !assignment.driverId || !assignment.scheduledAt) {
      setScheduleError('Select an active route, a bus, a registered driver and a departure time.');
      return;
    }
    const scheduledAt = new Date(assignment.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      setScheduleError('Enter a valid departure time.');
      return;
    }
    if (scheduledAt <= new Date()) {
      setScheduleError('Departure time must be in the future.');
      return;
    }
    setScheduleError('');
    setScheduling(true);
    const ok = await scheduleTrip({ ...assignment, scheduledAt: scheduledAt.toISOString() });
    setScheduling(false);
    if (ok) {
      setScheduleOpen(false);
      setScheduleError('');
    }
  };

  const handleEnd = async () => {
    if (!tripToEnd) return;
    setEnding(true);
    const ok = await endTrip(tripToEnd.id);
    setEnding(false);
    if (ok) setTripToEnd(null);
  };

  const filterOptions: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: 'All', count: counts.all },
    { value: 'active', label: 'Active', count: counts.active },
    { value: 'scheduled', label: 'Scheduled', count: counts.scheduled },
    { value: 'completed', label: 'Completed', count: counts.completed },
    ...(counts.cancelled ? [{ value: 'cancelled' as Filter, label: 'Cancelled', count: counts.cancelled }] : []),
  ];

  return (
    <div className="space-y-5">
      <AppBanner
        eyebrow="Trip management"
        title="Plan departures. Watch every journey."
        description="Schedule trips on active routes with a registered driver and bus, then follow departure, boarding and completion in real time."
      />

      <Card
        title="Trips"
        subtitle={`${data.trips.length} trip${data.trips.length === 1 ? '' : 's'} · ${counts.active} active · ${counts.scheduled} scheduled`}
        actions={<Button size="sm" onClick={openSchedule}><Plus size={15} /> Schedule trip</Button>}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] max-w-sm flex-1">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input className="pl-9" placeholder="Search bus, driver or route" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search trips" />
          </div>
          <Segmented value={statusFilter} onChange={setStatusFilter} options={filterOptions} />
        </div>

        {!shown.length ? (
          <EmptyState
            icon={data.trips.length ? <Search size={20} /> : <CalendarClock size={20} />}
            title={data.trips.length ? 'No trips match' : 'No trips yet'}
            description={data.trips.length
              ? 'Adjust the status filter or search text to see more trips.'
              : 'Schedule a trip for an active route, a bus and a registered driver.'}
            action={!data.trips.length ? <Button size="sm" onClick={openSchedule}><Plus size={14} /> Schedule trip</Button> : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                  <th className="py-2.5 pr-3">Route</th>
                  <th className="pr-3">Bus</th>
                  <th className="pr-3">Driver</th>
                  <th className="pr-3">Status</th>
                  <th className="pr-3">Departure / started</th>
                  <th className="pr-3">Duration</th>
                  <th className="pr-3">Boarded</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(t => {
                  const mins = durationMinutes(t);
                  return (
                    <tr key={t.id} className="border-b border-slate-100 transition-colors last:border-0 hover:bg-slate-50/60 dark:border-white/[0.05] dark:hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-semibold text-navy-900 dark:text-white">{routeOfTrip(data, t)?.name ?? '—'}</td>
                      <td className="pr-3 text-slate-600 dark:text-slate-300">{busOfTrip(data, t)?.number ?? '—'}</td>
                      <td className="pr-3 text-slate-600 dark:text-slate-300">{driverOfTrip(data, t)?.full_name ?? '—'}</td>
                      <td className="pr-3"><TripBadge s={t.status} /></td>
                      <td className="whitespace-nowrap pr-3 text-xs text-slate-600 dark:text-slate-300">
                        {t.started_at ? dateTime(t.started_at) : <><Clock size={11} className="mr-1 inline text-slate-400" />{dateTime(t.scheduled_at)}</>}
                      </td>
                      <td className="pr-3 text-xs tabular text-slate-600 dark:text-slate-300">
                        {t.status === 'completed' && mins != null ? `${mins} min`
                          : t.status === 'active' ? (t.eta_minutes != null ? `~${t.eta_minutes} min left` : 'In progress')
                            : t.estimated_duration_min != null ? `~${t.estimated_duration_min} min planned` : '—'}
                      </td>
                      <td className="pr-3 tabular text-slate-600 dark:text-slate-300">{tripBoardCount(data, t.id)}</td>
                      <td className="text-right">
                        {t.status === 'active' && <Button size="sm" variant="danger" onClick={() => setTripToEnd(t)}><Square size={12} /> End trip</Button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          ETA and duration values are estimates computed from route distance and historical trip durations. Drivers start and finish trips
          from the driver console; administrators can end an active trip here.
        </p>
      </Card>

      <Modal
        open={scheduleOpen}
        title="Schedule a trip"
        subtitle="The assigned driver can start it once the departure time arrives."
        onClose={() => setScheduleOpen(false)}
      >
        <form onSubmit={submitSchedule} className="space-y-4" noValidate>
          <Field label="Route" hint={!activeRoutes.length ? 'No active routes — activate one on the Routes page first.' : undefined}>
            <Select value={assignment.routeId} onChange={e => setAssignment({ ...assignment, routeId: e.target.value })}>
              <option value="">Select route…</option>
              {activeRoutes.map(route => <option key={route.id} value={route.id}>{route.name} · {route.stops.length} stops</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Bus">
              <Select value={assignment.busId} onChange={e => setAssignment({ ...assignment, busId: e.target.value })}>
                <option value="">Select bus…</option>
                {data.buses.map(bus => <option key={bus.id} value={bus.id}>{bus.number} · {bus.capacity} seats</option>)}
              </Select>
            </Field>
            <Field label="Driver">
              <Select value={assignment.driverId} onChange={e => setAssignment({ ...assignment, driverId: e.target.value })}>
                <option value="">Select driver…</option>
                {data.drivers.map(driver => <option key={driver.id} value={driver.id}>{driver.full_name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Departure time" hint="Must be in the future (your local time).">
            <Input type="datetime-local" value={assignment.scheduledAt}
              onChange={e => setAssignment({ ...assignment, scheduledAt: e.target.value })} />
          </Field>
          {!data.buses.length && <p className="text-xs text-amber-600 dark:text-amber-300">Add a bus first on the Buses page.</p>}
          {!data.drivers.length && <p className="text-xs text-amber-600 dark:text-amber-300">Register a driver first on the Drivers page.</p>}
          {scheduleError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{scheduleError}</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Badge tone={activeRoutes.length && data.buses.length && data.drivers.length ? 'blue' : 'amber'}>
              {activeRoutes.length} active route{activeRoutes.length === 1 ? '' : 's'} · {data.buses.length} bus{data.buses.length === 1 ? '' : 'es'} · {data.drivers.length} driver{data.drivers.length === 1 ? '' : 's'}
            </Badge>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setScheduleOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={scheduling || !activeRoutes.length || !data.buses.length || !data.drivers.length}>
                {scheduling ? 'Scheduling…' : 'Schedule trip'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(tripToEnd)}
        title="End this trip?"
        description={tripToEnd
          ? `End the active trip on ${routeOfTrip(data, tripToEnd)?.name ?? 'this route'} with bus ${busOfTrip(data, tripToEnd)?.number ?? '—'}? Live tracking stops and parents are no longer shown a live journey.`
          : ''}
        confirmLabel="End trip"
        busy={ending}
        onConfirm={() => void handleEnd()}
        onClose={() => setTripToEnd(null)}
      />
    </div>
  );
}
