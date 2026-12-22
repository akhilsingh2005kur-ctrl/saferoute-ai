import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Button, Card, EmptyState, Input, Modal, Select, TripBadge, dateTime } from '../components/ui';
import { busOfTrip, driverOfTrip, durationMinutes, routeOfTrip, tripBoardCount } from '../lib/selectors';

export default function Trips() {
  const { data, endTrip, scheduleTrip } = useApp();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [assignment, setAssignment] = useState({
    routeId: data.routes[0]?.id ?? '',
    busId: data.buses[0]?.id ?? '',
    driverId: data.drivers[0]?.id ?? '',
    scheduledAt: new Date(Date.now() - new Date().getTimezoneOffset() * 60_000 + 5 * 60_000).toISOString().slice(0, 16),
  });
  const shown = data.trips.filter(t => (statusFilter === 'all' || t.status === statusFilter) &&
    (busOfTrip(data, t)?.number.toLowerCase().includes(query.toLowerCase()) ||
      driverOfTrip(data, t)?.full_name.toLowerCase().includes(query.toLowerCase()) ||
      routeOfTrip(data, t)?.name.toLowerCase().includes(query.toLowerCase())));
  const submitSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assignment.routeId || !assignment.busId || !assignment.driverId || !assignment.scheduledAt) {
      setScheduleError('Select an active route, bus, registered driver, and departure time.');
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
    try {
      await scheduleTrip({ ...assignment, scheduledAt: scheduledAt.toISOString() });
      setScheduleOpen(false);
    } catch (cause) {
      setScheduleError(cause instanceof Error ? cause.message : 'Could not schedule this trip.');
    }
  };

  return (
    <Card title="Trip Management" subtitle={`${data.trips.length} trips · active, scheduled and historical`}
      actions={<Button size="sm" onClick={() => {
        setAssignment({
          routeId: data.routes[0]?.id ?? '',
          busId: data.buses[0]?.id ?? '',
          driverId: data.drivers[0]?.id ?? '',
          scheduledAt: new Date(Date.now() - new Date().getTimezoneOffset() * 60_000 + 5 * 60_000).toISOString().slice(0, 16),
        });
        setScheduleError('');
        setScheduleOpen(true);
      }}><Plus size={15} /> Schedule trip</Button>}>
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm"><Input placeholder="Search bus, driver or route" value={query} onChange={e => setQuery(e.target.value)} /></div>
        <div className="flex gap-1.5">{['all', 'active', 'completed', 'scheduled'].map(s => (
          <Button key={s} size="sm" variant={statusFilter === s ? 'primary' : 'secondary'} onClick={() => setStatusFilter(s)} className="capitalize">{s}</Button>
        ))}</div>
      </div>
      {!shown.length ? <EmptyState title="No trips match" description="Schedule a trip for a registered driver or adjust your filters." /> :
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700">
            <th className="py-2 pr-3">Route</th><th className="pr-3">Bus</th><th className="pr-3">Driver</th>
            <th className="pr-3">Status</th><th className="pr-3">Departure / started</th><th className="pr-3">Duration</th><th className="pr-3">Boarded</th><th>Action</th>
          </tr></thead>
          <tbody>{shown.map(t => <tr key={t.id} className="border-b border-slate-100 dark:border-navy-800/60">
            <td className="py-3 pr-3 font-medium">{routeOfTrip(data, t)?.name ?? '—'}</td>
            <td className="pr-3">{busOfTrip(data, t)?.number ?? '—'}</td>
            <td className="pr-3">{driverOfTrip(data, t)?.full_name ?? '—'}</td>
            <td className="pr-3"><TripBadge s={t.status} /></td>
            <td className="pr-3 whitespace-nowrap">{dateTime(t.started_at ?? t.scheduled_at)}</td>
            <td className="pr-3">{durationMinutes(t) != null ? `${durationMinutes(t)} min` : t.eta_minutes != null ? `~${t.eta_minutes} min left` : '—'}</td>
            <td className="pr-3">{tripBoardCount(data, t.id)}</td>
            <td>{t.status === 'active' && <Button size="sm" variant="danger" onClick={() => void endTrip(t.id)}>End trip</Button>}</td>
          </tr>)}</tbody>
        </table></div>}
      <p className="mt-4 text-[11px] text-slate-500">ETA values are estimates computed from route distance and historical trip durations.</p>
      <Modal open={scheduleOpen} title="Schedule a trip" onClose={() => setScheduleOpen(false)}>
        <form onSubmit={submitSchedule} className="space-y-4">
          <div><label className="block text-xs font-medium mb-1.5">Route</label>
            <Select className="w-full" value={assignment.routeId} onChange={e => setAssignment({ ...assignment, routeId: e.target.value })}>
              <option value="">Select route…</option>
              {data.routes.filter(route => route.active).map(route => <option key={route.id} value={route.id}>{route.name}</option>)}
            </Select></div>
          <div><label className="block text-xs font-medium mb-1.5">Bus</label>
            <Select className="w-full" value={assignment.busId} onChange={e => setAssignment({ ...assignment, busId: e.target.value })}>
              <option value="">Select bus…</option>
              {data.buses.map(bus => <option key={bus.id} value={bus.id}>{bus.number} · {bus.capacity} seats</option>)}
            </Select></div>
          <div><label className="block text-xs font-medium mb-1.5">Driver</label>
            <Select className="w-full" value={assignment.driverId} onChange={e => setAssignment({ ...assignment, driverId: e.target.value })}>
              <option value="">Select driver…</option>
              {data.drivers.map(driver => <option key={driver.id} value={driver.id}>{driver.full_name}</option>)}
            </Select></div>
          <div><label className="block text-xs font-medium mb-1.5">Departure time</label>
            <Input type="datetime-local" value={assignment.scheduledAt}
              onChange={e => setAssignment({ ...assignment, scheduledAt: e.target.value })} /></div>
          {scheduleError && <p className="text-xs text-rose-600">{scheduleError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setScheduleOpen(false)}>Cancel</Button>
            <Button disabled={!data.routes.some(route => route.active) || !data.buses.length || !data.drivers.length}>Schedule trip</Button></div>
        </form>
      </Modal>
    </Card>
  );
}
