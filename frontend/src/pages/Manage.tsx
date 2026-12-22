import { useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Badge, Button, Card, EmptyState, Input, Modal, Select } from '../components/ui';

export function Buses() {
  const { data, saveBus, deleteBus } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<{ id?: string; number: string; capacity: string }>({ number: '', capacity: '40' });
  const [error, setError] = useState<string | null>(null);
  const shown = data.buses.filter(b => b.number.toLowerCase().includes(q.toLowerCase()));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.number.trim().length < 2) return setError('Enter a bus number.');
    const cap = Number(form.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 120) return setError('Capacity must be 1–120.');
    await saveBus({ id: form.id, number: form.number.trim(), capacity: cap });
    setModal(false); setError(null);
  };

  return <Card title="Buses" subtitle={`${data.buses.length} vehicles in fleet`}
    actions={<Button size="sm" onClick={() => { setForm({ number: '', capacity: '40' }); setError(null); setModal(true); }}><Plus size={15} /> Add bus</Button>}>
    <div className="relative mb-4 max-w-sm"><Search size={15} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" placeholder="Search bus number" value={q} onChange={e => setQ(e.target.value)} /></div>
    {!shown.length ? <EmptyState title="No buses found" description="Add a vehicle or adjust your search." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Bus number</th><th>Capacity</th><th className="text-right">Actions</th></tr></thead>
        <tbody>{shown.map(b => <tr key={b.id} className="border-b border-slate-100 dark:border-navy-800/60">
          <td className="py-3 font-semibold">{b.number}</td><td>{b.capacity} seats</td>
          <td className="text-right"><Button size="sm" variant="ghost" title="Edit" onClick={() => { setForm({ id: b.id, number: b.number, capacity: String(b.capacity) }); setError(null); setModal(true); }}><Pencil size={14} /></Button>
            <Button size="sm" variant="ghost" title="Delete" onClick={() => void deleteBus(b.id)}><Trash2 size={14} className="text-rose-500" /></Button></td>
        </tr>)}</tbody>
      </table></div>}
    <Modal open={modal} title={form.id ? 'Edit bus' : 'Add bus'} onClose={() => setModal(false)}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="block text-xs font-medium mb-1.5">Bus number</label><Input value={form.number} onChange={e => setForm({ ...form, number: e.target.value })} placeholder="SR-14" /></div>
        <div><label className="block text-xs font-medium mb-1.5">Capacity</label><Input type="number" min={1} max={120} value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button>Save</Button></div>
      </form>
    </Modal>
  </Card>;
}

export function Drivers() {
  const { data, saveDriver } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ id: '', license_no: '', phone: '' });
  const [error, setError] = useState<string | null>(null);
  const shown = data.drivers.filter(d => d.full_name.toLowerCase().includes(q.toLowerCase()) || d.license_no.toLowerCase().includes(q.toLowerCase()));
  const sampleShown = data.sampleDrivers.filter(d => d.full_name.toLowerCase().includes(q.toLowerCase()) || d.license_no.toLowerCase().includes(q.toLowerCase()));
  const candidates = data.profiles.filter(p => p.role !== 'admin' &&
    (!data.drivers.some(d => d.id === p.id) || p.id === form.id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.license_no.trim().length < 3) return setError('Enter a valid licence number.');
    await saveDriver({ id: form.id, license_no: form.license_no.trim(), phone: form.phone.trim() || null });
    setModal(false); setError(null);
  };

  return <div className="space-y-5">
  <Card title="Drivers" subtitle={`${data.drivers.length} account-linked drivers`}
    actions={<Button size="sm" onClick={() => { setForm({ id: candidates[0]?.id ?? '', license_no: '', phone: '' }); setError(null); setModal(true); }}><Plus size={15} /> Register driver</Button>}>
    <div className="relative mb-4 max-w-sm"><Search size={15} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" placeholder="Search name or licence" value={q} onChange={e => setQ(e.target.value)} /></div>
    {!shown.length ? <EmptyState title="No drivers found" description="Register a driver with an existing driver-profile account." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Name</th><th>Licence</th><th>Phone</th><th className="text-right">Actions</th></tr></thead>
        <tbody>{shown.map(d => <tr key={d.id} className="border-b border-slate-100 dark:border-navy-800/60">
          <td className="py-3 font-semibold">{d.full_name}</td><td className="font-mono text-xs">{d.license_no}</td><td>{d.phone ?? '—'}</td>
          <td className="text-right"><Button size="sm" variant="ghost" title="Edit" onClick={() => { setForm({ id: d.id, license_no: d.license_no, phone: d.phone ?? '' }); setError(null); setModal(true); }}><Pencil size={14} /></Button></td>
        </tr>)}</tbody>
      </table></div>}
    <p className="text-xs text-slate-500 mt-4">Driver role elevation is controlled server-side via RLS and the <code className="font-mono">assign_driver_role</code> database function.</p>
    <Modal open={modal} title={form.id ? 'Edit driver' : 'Register driver'} onClose={() => setModal(false)}>
      <form onSubmit={submit} className="space-y-4">
        {!form.id && <p className="text-xs text-slate-500">Create the driver's account through Supabase Auth first.</p>}
        <div><label className="block text-xs font-medium mb-1.5">Driver account</label>
          <Select className="w-full" disabled={Boolean(form.id)} value={form.id} onChange={e => setForm({ ...form, id: e.target.value })}>
            <option value="">Select an account…</option>
            {candidates.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select></div>
        <div><label className="block text-xs font-medium mb-1.5">Licence number</label><Input value={form.license_no} onChange={e => setForm({ ...form, license_no: e.target.value })} placeholder="DL-2024-12345" /></div>
        <div><label className="block text-xs font-medium mb-1.5">Phone</label><Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+91-9000000000" /></div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button disabled={!form.id}>Save</Button></div>
      </form>
    </Modal>
  </Card>
  <Card title="Sample Driver Roster" subtitle={`${data.sampleDrivers.length} fictional records · not eligible for trips`}
    actions={<Badge tone="amber">SAMPLE</Badge>}>
    {!sampleShown.length ? <EmptyState title="No sample drivers found" description="Adjust your search to see the sample roster." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Name</th><th>Licence</th><th>Phone</th><th>Label</th></tr></thead>
        <tbody>{sampleShown.map(d => <tr key={d.id} className="border-b border-slate-100 dark:border-navy-800/60">
          <td className="py-3 font-semibold">{d.full_name}</td><td className="font-mono text-xs">{d.license_no}</td><td>{d.phone ?? '—'}</td>
          <td><Badge tone="amber">SAMPLE</Badge></td>
        </tr>)}</tbody>
      </table></div>}
  </Card>
  </div>;
}

export function Students() {
  const { data, saveStudent, deleteStudent } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<{ id?: string; full_name: string; parent_id: string; stop_id: string; grade: string }>({ full_name: '', parent_id: '', stop_id: '', grade: '' });
  const [error, setError] = useState<string | null>(null);
  const allStops = data.routes.flatMap(r => r.stops);
  const stopsById = new Map(allStops.map(stop => [stop.id, stop]));
  const parentsById = new Map(data.sampleParents.map(parent => [parent.id, parent]));
  const shown = data.students.filter(s => s.full_name.toLowerCase().includes(q.toLowerCase()));
  const sampleShown = data.sampleStudents.filter(student => {
    const parentName = parentsById.get(student.parent_id)?.full_name ?? '';
    const stopName = stopsById.get(student.stop_id)?.name ?? '';
    const search = q.toLowerCase();
    return student.full_name.toLowerCase().includes(search) ||
      parentName.toLowerCase().includes(search) || stopName.toLowerCase().includes(search);
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) return setError('Enter the student’s full name.');
    if (!form.parent_id) return setError('Select a parent account.');
    await saveStudent({ id: form.id, full_name: form.full_name.trim(), parent_id: form.parent_id, stop_id: form.stop_id || null, grade: form.grade.trim() || null });
    setModal(false); setError(null);
  };

  return <div className="space-y-5">
  <Card title="Students" subtitle={`${data.students.length} account-linked students · parent-linked records protected by RLS`}
    actions={<Button size="sm" onClick={() => { setForm({ full_name: '', parent_id: data.profiles.find(p => p.role === 'parent')?.id ?? '', stop_id: allStops[0]?.id ?? '', grade: '' }); setError(null); setModal(true); }}><Plus size={15} /> Add student</Button>}>
    <div className="relative mb-4 max-w-sm"><Search size={15} className="absolute left-3 top-3 text-slate-400" /><Input className="pl-9" placeholder="Search student" value={q} onChange={e => setQ(e.target.value)} /></div>
    {!shown.length ? <EmptyState title="No students found" description="Add a student or adjust your search." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Student</th><th>Grade</th><th>Pickup stop</th><th>Parent</th><th className="text-right">Actions</th></tr></thead>
        <tbody>{shown.map(s => <tr key={s.id} className="border-b border-slate-100 dark:border-navy-800/60">
          <td className="py-3 font-semibold">{s.full_name}</td><td>{s.grade ?? '—'}</td>
          <td>{allStops.find(x => x.id === s.stop_id)?.name ?? 'Unassigned'}</td>
          <td>{data.profiles.find(p => p.id === s.parent_id)?.full_name ?? '—'}</td>
          <td className="text-right">
            <Button size="sm" variant="ghost" title="Edit" onClick={() => { setForm({ id: s.id, full_name: s.full_name, parent_id: s.parent_id, stop_id: s.stop_id ?? '', grade: s.grade ?? '' }); setError(null); setModal(true); }}><Pencil size={14} /></Button>
            <Button size="sm" variant="ghost" title="Delete" onClick={() => void deleteStudent(s.id)}><Trash2 size={14} className="text-rose-500" /></Button>
          </td>
        </tr>)}</tbody>
      </table></div>}
    <Modal open={modal} title={form.id ? 'Edit student' : 'Add student'} onClose={() => setModal(false)}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="block text-xs font-medium mb-1.5">Full name</label><Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Ananya Sharma" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-xs font-medium mb-1.5">Grade</label><Input value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} placeholder="Grade 4" /></div>
          <div><label className="block text-xs font-medium mb-1.5">Parent</label>
            <Select className="w-full" value={form.parent_id} onChange={e => setForm({ ...form, parent_id: e.target.value })}>
              {data.profiles.filter(p => p.role === 'parent').map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </Select></div>
        </div>
        <div><label className="block text-xs font-medium mb-1.5">Pickup stop</label>
          <Select className="w-full" value={form.stop_id} onChange={e => setForm({ ...form, stop_id: e.target.value })}>
            <option value="">Unassigned</option>
            {allStops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select></div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button><Button>Save</Button></div>
      </form>
    </Modal>
  </Card>
  <Card title="Sample Student Roster" subtitle={`${data.sampleStudents.length} fictional students · ${data.sampleParents.length} linked sample parents · locations assigned to route stops`}
    actions={<Badge tone="amber">SAMPLE</Badge>}>
    {!sampleShown.length ? <EmptyState title="No sample students found" description="Adjust your search to see the sample roster." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Student</th><th>Grade</th><th>Pickup location</th><th>Parent</th><th>Label</th></tr></thead>
        <tbody>{sampleShown.map(student => {
          const stop = stopsById.get(student.stop_id);
          return <tr key={student.id} className="border-b border-slate-100 dark:border-navy-800/60">
            <td className="py-3 font-semibold">{student.full_name}</td>
            <td>{student.grade}</td>
            <td>{stop ? <>{stop.name} <span className="text-xs text-slate-500">({stop.lat.toFixed(4)}, {stop.lng.toFixed(4)})</span></> : 'Unassigned'}</td>
            <td>{parentsById.get(student.parent_id)?.full_name ?? 'Missing sample parent'}</td>
            <td><Badge tone="amber">SAMPLE</Badge></td>
          </tr>;
        })}</tbody>
      </table></div>}
  </Card>
  <Card title="Sample Parent Roster" subtitle={`${data.sampleParents.length} fictional, non-login parent records`}
    actions={<Badge tone="amber">SAMPLE</Badge>}>
    {!data.sampleParents.length ? <EmptyState title="No sample parents" description="No sample parent records are available." /> :
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700"><th className="py-2">Parent reference</th><th>Name</th><th>Label</th></tr></thead>
        <tbody>{data.sampleParents.map(parent => <tr key={parent.id} className="border-b border-slate-100 dark:border-navy-800/60">
          <td className="py-3 font-mono text-xs">{parent.id}</td><td className="font-semibold">{parent.full_name}</td>
          <td><Badge tone="amber">SAMPLE</Badge></td>
        </tr>)}</tbody>
      </table></div>}
  </Card>
  </div>;
}
