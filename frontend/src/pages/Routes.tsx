import { useState } from 'react';
import { MapPin, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, cx,
} from '../components/ui';
import LiveMap from '../components/LiveMap';
import type { RouteStop } from '../types';

type RouteForm = { id?: string; name: string; deviation_threshold_m: number; average_duration_min: number; active: boolean };
type StopForm = { id?: string; route_id: string; seq: number; name: string; lat: string; lng: string };

export default function Routes() {
  const { data, saveRoute, saveStop, deleteStop } = useApp();
  const [selected, setSelected] = useState<string | null>(data.routes[0]?.id ?? null);
  const [routeModal, setRouteModal] = useState(false);
  const [stopModal, setStopModal] = useState(false);
  const [editRoute, setEditRoute] = useState<RouteForm | null>(null);
  const [editStop, setEditStop] = useState<StopForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingRoute, setSavingRoute] = useState(false);
  const [savingStop, setSavingStop] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [stopToDelete, setStopToDelete] = useState<RouteStop | null>(null);
  const [deletingStop, setDeletingStop] = useState(false);

  const route = data.routes.find(r => r.id === selected) ?? data.routes[0];

  const openNewRoute = () => {
    setEditRoute({ name: '', deviation_threshold_m: 200, average_duration_min: 24, active: true });
    setError(null);
    setRouteModal(true);
  };
  const openEditRoute = (r: NonNullable<typeof route>) => {
    setEditRoute({ id: r.id, name: r.name, deviation_threshold_m: r.deviation_threshold_m, average_duration_min: r.average_duration_min, active: r.active });
    setError(null);
    setRouteModal(true);
  };
  const openStop = (form: StopForm) => {
    setEditStop(form);
    setError(null);
    setStopModal(true);
  };

  const submitRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRoute) return;
    if (editRoute.name.trim().length < 3) return setError('Route name must be at least 3 characters.');
    if (!Number.isFinite(editRoute.deviation_threshold_m) || editRoute.deviation_threshold_m < 50 || editRoute.deviation_threshold_m > 2000)
      return setError('Deviation threshold must be between 50 and 2000 metres.');
    if (!Number.isFinite(editRoute.average_duration_min) || editRoute.average_duration_min < 1 || editRoute.average_duration_min > 300)
      return setError('Average duration must be between 1 and 300 minutes.');
    setSavingRoute(true);
    const ok = await saveRoute({
      ...editRoute,
      name: editRoute.name.trim(),
      deviation_threshold_m: Math.round(editRoute.deviation_threshold_m),
      average_duration_min: Math.round(editRoute.average_duration_min),
    });
    setSavingRoute(false);
    if (ok) {
      setRouteModal(false);
      setError(null);
    }
  };

  const submitStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStop) return;
    const lat = Number(editStop.lat);
    const lng = Number(editStop.lng);
    if (!editStop.name.trim() || !Number.isInteger(editStop.seq) || editStop.seq < 1)
      return setError('Enter a stop name and a whole sequence number of 1 or more.');
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180)
      return setError('Enter a valid latitude (−90 to 90) and longitude (−180 to 180).');
    setSavingStop(true);
    const ok = await saveStop({
      id: editStop.id, route_id: editStop.route_id, seq: editStop.seq,
      name: editStop.name.trim(), lat, lng,
    });
    setSavingStop(false);
    if (ok) {
      setStopModal(false);
      setError(null);
    }
  };

  const toggleActive = async () => {
    if (!route) return;
    setToggling(true);
    await saveRoute({
      id: route.id, name: route.name, average_duration_min: route.average_duration_min,
      deviation_threshold_m: route.deviation_threshold_m, active: !route.active,
    });
    setToggling(false);
  };

  const confirmDeleteStop = async () => {
    if (!stopToDelete) return;
    setDeletingStop(true);
    const ok = await deleteStop(stopToDelete.id);
    setDeletingStop(false);
    if (ok) setStopToDelete(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold tracking-tight text-navy-900 dark:text-white">Route planning</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Manage planned routes, stop coordinates and per-route anomaly thresholds.</p>
        </div>
        <Button onClick={openNewRoute}><Plus size={16} /> New route</Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Routes" subtitle={`${data.routes.length} planned route${data.routes.length === 1 ? '' : 's'} · ${data.routes.filter(r => r.active).length} active`}>
          {!data.routes.length ? (
            <EmptyState title="No routes yet" description="Create your first route and add its stops." action={<Button size="sm" onClick={openNewRoute}><Plus size={14} /> New route</Button>} />
          ) : (
            <div className="space-y-2">
              {data.routes.map(r => (
                <button key={r.id} type="button" onClick={() => setSelected(r.id)}
                  className={cx(
                    'w-full rounded-xl border p-3 text-left transition',
                    route?.id === r.id
                      ? 'border-brand-500 bg-brand-50/70 shadow-sm ring-2 ring-brand-500/10 dark:border-blue-400/50 dark:bg-brand-500/10'
                      : 'border-slate-200 hover:border-brand-300 hover:bg-slate-50/60 dark:border-white/[0.07] dark:hover:border-blue-400/30 dark:hover:bg-white/[0.03]',
                  )}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-navy-900 dark:text-white">{r.name}</span>
                    <Badge tone={r.active ? 'green' : 'slate'} dot>{r.active ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {r.stops.length} stop{r.stops.length === 1 ? '' : 's'} · {r.average_duration_min} min avg · {r.deviation_threshold_m} m threshold
                  </p>
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card
          title={route ? route.name : 'Route details'}
          subtitle={route ? `${route.stops.length} planned stop${route.stops.length === 1 ? '' : 's'} · ${route.average_duration_min} min average duration` : 'Select a route'}
          actions={route && <Badge tone={route.active ? 'green' : 'slate'} dot>{route.active ? 'Active · schedulable' : 'Inactive'}</Badge>}
          className="lg:col-span-2"
        >
          {!route ? (
            <EmptyState title="No route selected" description="Create a route to plan stops, view it on the map and configure deviation alerts." />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" disabled={toggling} onClick={() => void toggleActive()}>
                  <Power size={14} /> {toggling ? 'Updating…' : route.active ? 'Deactivate route' : 'Activate route'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => openEditRoute(route)}><Pencil size={14} /> Edit route</Button>
                <Button size="sm" onClick={() => openStop({ route_id: route.id, seq: route.stops.length + 1, name: '', lat: '', lng: '' })}><Plus size={14} /> Add stop</Button>
              </div>
              {!route.active && (
                <p className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                  This route is inactive and hidden from the trip scheduler. Activate it to schedule new trips on it.
                </p>
              )}
              <LiveMap
                stops={route.stops}
                position={null}
                routes={data.routes.filter(r => r.id !== route.id).map(r => ({ id: r.id, name: r.name, stops: r.stops }))}
                height={270}
                emptyTitle="No stops on this route yet"
                emptyText="Add at least two stops to draw the route on the map."
              />
              <div className="mt-4 space-y-2">
                {!route.stops.length ? (
                  <EmptyState
                    icon={<MapPin size={20} />}
                    title="No stops yet"
                    description="Add the first stop with its latitude and longitude to start drawing this route."
                    action={<Button size="sm" onClick={() => openStop({ route_id: route.id, seq: 1, name: '', lat: '', lng: '' })}><Plus size={14} /> Add first stop</Button>}
                  />
                ) : route.stops.map((s, i) => (
                  <div key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3 text-sm dark:border-white/[0.07]">
                    <span className={cx(
                      'grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white shadow-sm',
                      i === route.stops.length - 1 ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : 'bg-gradient-to-br from-brand-500 to-indigo-600',
                    )}>{s.seq}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-navy-900 dark:text-white">{s.name}{i === route.stops.length - 1 ? <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">Final stop</span> : null}</p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</p>
                    </div>
                    <Button size="sm" variant="ghost" title="Edit stop" aria-label={`Edit ${s.name}`}
                      onClick={() => openStop({ id: s.id, route_id: route.id, seq: s.seq, name: s.name, lat: String(s.lat), lng: String(s.lng) })}>
                      <Pencil size={14} />
                    </Button>
                    <Button size="sm" variant="ghost" title="Delete stop" aria-label={`Delete ${s.name}`}
                      onClick={() => setStopToDelete(s)}>
                      <Trash2 size={14} className="text-rose-500" />
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Modal open={routeModal} title={editRoute?.id ? 'Edit route' : 'New route'} subtitle="Routes group ordered stops, timing and the anomaly threshold." onClose={() => setRouteModal(false)}>
        {editRoute && (
          <form onSubmit={submitRoute} className="space-y-4" noValidate>
            <Field label="Route name">
              <Input value={editRoute.name} onChange={e => setEditRoute({ ...editRoute, name: e.target.value })} placeholder="Green School — West" maxLength={80} />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Deviation threshold (m)" hint="50–2000 metres">
                <Input type="number" min={50} max={2000} value={Number.isFinite(editRoute.deviation_threshold_m) ? editRoute.deviation_threshold_m : ''}
                  onChange={e => setEditRoute({ ...editRoute, deviation_threshold_m: e.target.value === '' ? NaN : Number(e.target.value) })} />
              </Field>
              <Field label="Average duration (min)" hint="Used when scheduling trips on this route">
                <Input type="number" min={1} max={300} value={Number.isFinite(editRoute.average_duration_min) ? editRoute.average_duration_min : ''}
                  onChange={e => setEditRoute({ ...editRoute, average_duration_min: e.target.value === '' ? NaN : Number(e.target.value) })} />
              </Field>
            </div>
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-white/[0.08]">
              <input type="checkbox" checked={editRoute.active} onChange={e => setEditRoute({ ...editRoute, active: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand-600" />
              <span>
                <span className="block font-semibold text-navy-900 dark:text-white">Route is active</span>
                <span className="mt-0.5 block leading-relaxed text-slate-500 dark:text-slate-400">Active routes can be chosen when scheduling new trips.</span>
              </span>
            </label>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setRouteModal(false)}>Cancel</Button>
              <Button type="submit" disabled={savingRoute}>{savingRoute ? 'Saving…' : 'Save route'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={stopModal} title={editStop?.id ? 'Edit stop' : 'Add stop'} subtitle="Stops are drawn in sequence order on the map." onClose={() => setStopModal(false)}>
        {editStop && (
          <form onSubmit={submitStop} className="space-y-4" noValidate>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Sequence">
                <Input type="number" min={1} value={Number.isFinite(editStop.seq) ? editStop.seq : ''}
                  onChange={e => setEditStop({ ...editStop, seq: e.target.value === '' ? NaN : Number(e.target.value) })} />
              </Field>
              <div className="col-span-2">
                <Field label="Stop name">
                  <Input value={editStop.name} onChange={e => setEditStop({ ...editStop, name: e.target.value })} placeholder="Oak Street" maxLength={80} />
                </Field>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitude" hint="−90 to 90">
                <Input type="number" step="any" value={editStop.lat} onChange={e => setEditStop({ ...editStop, lat: e.target.value })} placeholder="12.9400" />
              </Field>
              <Field label="Longitude" hint="−180 to 180">
                <Input type="number" step="any" value={editStop.lng} onChange={e => setEditStop({ ...editStop, lng: e.target.value })} placeholder="77.6100" />
              </Field>
            </div>
            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setStopModal(false)}>Cancel</Button>
              <Button type="submit" disabled={savingStop}>{savingStop ? 'Saving…' : 'Save stop'}</Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(stopToDelete)}
        title="Delete this stop?"
        description={stopToDelete
          ? `"${stopToDelete.name}" will be removed from this route. Students assigned to it become unassigned unless another record still references it.`
          : ''}
        confirmLabel="Delete stop"
        busy={deletingStop}
        onConfirm={() => void confirmDeleteStop()}
        onClose={() => setStopToDelete(null)}
      />
    </div>
  );
}
