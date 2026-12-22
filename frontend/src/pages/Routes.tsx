import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, EmptyState, Input, Modal, cx } from '../components/ui';
import LiveMap from '../components/LiveMap';

export default function Routes() {
  const { data, saveRoute, saveStop, deleteStop } = useApp();
  const [selected, setSelected] = useState<string | null>(data.routes[0]?.id ?? null);
  const [routeModal, setRouteModal] = useState(false);
  const [stopModal, setStopModal] = useState(false);
  const [editRoute, setEditRoute] = useState<{ id?: string; name: string; deviation_threshold_m: number; average_duration_min: number } | null>(null);
  const [editStop, setEditStop] = useState<{ id?: string; route_id: string; seq: number; name: string; lat: string; lng: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const route = data.routes.find(r => r.id === selected) ?? data.routes[0];

  const submitRoute = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editRoute) return;
    if (editRoute.name.trim().length < 3) return setError('Route name must be at least 3 characters.');
    await saveRoute({ ...editRoute, name: editRoute.name.trim() });
    setRouteModal(false); setError(null);
  };

  const submitStop = async (e: React.FormEvent) => {
    e.preventDefault(); if (!editStop) return;
    const lat = Number(editStop.lat), lng = Number(editStop.lng);
    if (!editStop.name.trim() || editStop.seq < 1) return setError('Enter a stop name and sequence ≥ 1.');
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180)
      return setError('Enter valid latitude and longitude.');
    await saveStop({ id: editStop.id, route_id: editStop.route_id, seq: editStop.seq, name: editStop.name.trim(), lat, lng });
    setStopModal(false); setError(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage planned routes, stop coordinates and anomaly thresholds.</p>
        <Button onClick={() => { setEditRoute({ name: '', deviation_threshold_m: 200, average_duration_min: 24 }); setError(null); setRouteModal(true); }}>
          <Plus size={16} /> New route
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Card title="Routes">
          {!data.routes.length ? <EmptyState title="No routes" description="Create your first route." />
            : <div className="space-y-2">
              {data.routes.map(r => (
                <button key={r.id} onClick={() => setSelected(r.id)}
                  className={cx('w-full text-left rounded-xl border p-3 transition',
                    route?.id === r.id ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10' : 'border-slate-200 dark:border-navy-700 hover:border-brand-300')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{r.name}</span>
                    <Badge tone={r.active ? 'green' : 'slate'}>{r.active ? 'Active' : 'Inactive'}</Badge>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{r.stops.length} stops · {r.average_duration_min} min avg · {r.deviation_threshold_m} m threshold</p>
                </button>
              ))}
            </div>}
        </Card>

        <Card title={route ? route.name : 'Route details'} subtitle={route ? `${route.stops.length} planned stops` : undefined} className="lg:col-span-2">
          {!route ? <EmptyState title="No route selected" description="Create or select a route." /> : <>
            <div className="flex flex-wrap gap-2 mb-4">
              <Button size="sm" variant="secondary" onClick={() => { setEditRoute({ id: route.id, name: route.name, deviation_threshold_m: route.deviation_threshold_m, average_duration_min: route.average_duration_min }); setError(null); setRouteModal(true); }}><Pencil size={14} /> Edit route</Button>
              <Button size="sm" onClick={() => { setEditStop({ route_id: route.id, seq: route.stops.length + 1, name: '', lat: '', lng: '' }); setError(null); setStopModal(true); }}><Plus size={14} /> Add stop</Button>
            </div>
            <LiveMap stops={route.stops} position={null} height={260} />
            <div className="mt-4 space-y-2">
              {route.stops.map(s => <div key={s.id} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-navy-700 p-2.5 text-sm">
                <span className="w-6 h-6 rounded-lg bg-brand-600 text-white text-xs font-bold grid place-items-center">{s.seq}</span>
                <div className="flex-1 min-w-0"><p className="font-medium truncate">{s.name}</p><p className="text-[11px] text-slate-500 font-mono">{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</p></div>
                <Button size="sm" variant="ghost" title="Edit stop" onClick={() => { setEditStop({ id: s.id, route_id: route.id, seq: s.seq, name: s.name, lat: String(s.lat), lng: String(s.lng) }); setError(null); setStopModal(true); }}><Pencil size={14} /></Button>
                <Button size="sm" variant="ghost" title="Delete stop" onClick={() => void deleteStop(s.id)}><Trash2 size={14} className="text-rose-500" /></Button>
              </div>)}
            </div>
          </>}
        </Card>
      </div>

      <Modal open={routeModal} title={editRoute?.id ? 'Edit route' : 'New route'} onClose={() => setRouteModal(false)}>
        {editRoute && <form onSubmit={submitRoute} className="space-y-4">
          <div><label className="block text-xs font-medium mb-1.5">Route name</label><Input value={editRoute.name} onChange={e => setEditRoute({ ...editRoute, name: e.target.value })} placeholder="Green School — West" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium mb-1.5">Deviation threshold (m)</label><Input type="number" min={50} max={2000} value={editRoute.deviation_threshold_m} onChange={e => setEditRoute({ ...editRoute, deviation_threshold_m: Number(e.target.value) })} /></div>
            <div><label className="block text-xs font-medium mb-1.5">Average duration (min)</label><Input type="number" min={1} max={300} value={editRoute.average_duration_min} onChange={e => setEditRoute({ ...editRoute, average_duration_min: Number(e.target.value) })} /></div>
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setRouteModal(false)}>Cancel</Button><Button>Save route</Button></div>
        </form>}
      </Modal>

      <Modal open={stopModal} title={editStop?.id ? 'Edit stop' : 'Add stop'} onClose={() => setStopModal(false)}>
        {editStop && <form onSubmit={submitStop} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div><label className="block text-xs font-medium mb-1.5">Sequence</label><Input type="number" min={1} value={editStop.seq} onChange={e => setEditStop({ ...editStop, seq: Number(e.target.value) })} /></div>
            <div className="col-span-2"><label className="block text-xs font-medium mb-1.5">Stop name</label><Input value={editStop.name} onChange={e => setEditStop({ ...editStop, name: e.target.value })} placeholder="Oak Street" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium mb-1.5">Latitude</label><Input type="number" step="any" value={editStop.lat} onChange={e => setEditStop({ ...editStop, lat: e.target.value })} placeholder="12.9400" /></div>
            <div><label className="block text-xs font-medium mb-1.5">Longitude</label><Input type="number" step="any" value={editStop.lng} onChange={e => setEditStop({ ...editStop, lng: e.target.value })} placeholder="77.6100" /></div>
          </div>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setStopModal(false)}>Cancel</Button><Button>Save stop</Button></div>
        </form>}
      </Modal>
    </div>
  );
}
