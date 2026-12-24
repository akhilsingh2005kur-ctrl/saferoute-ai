import { useState } from 'react';
import { Bus as BusIcon, Pencil, Plus, Search, Trash2, UserCog } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Select, initials,
} from '../components/ui';
import type { Bus, Student } from '../types';

/* ---------------------------------- Buses --------------------------------- */

export function Buses() {
  const { data, saveBus, deleteBus } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<{ id?: string; number: string; capacity: string }>({ number: '', capacity: '40' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busToDelete, setBusToDelete] = useState<Bus | null>(null);
  const [deleting, setDeleting] = useState(false);

  const query = q.trim().toLowerCase();
  const shown = data.buses.filter(b => !query || b.number.toLowerCase().includes(query));
  const totalSeats = data.buses.reduce((sum, b) => sum + b.capacity, 0);

  const open = (next: { id?: string; number: string; capacity: string }) => {
    setForm(next);
    setError(null);
    setModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const number = form.number.trim();
    if (number.length < 2) return setError('Enter a bus number with at least 2 characters.');
    const capacity = Number(form.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 120) return setError('Capacity must be a whole number between 1 and 120.');
    setSaving(true);
    const ok = await saveBus({ id: form.id, number, capacity });
    setSaving(false);
    if (ok) {
      setModal(false);
      setError(null);
    }
  };

  const confirmDelete = async () => {
    if (!busToDelete) return;
    setDeleting(true);
    await deleteBus(busToDelete.id);
    setDeleting(false);
    setBusToDelete(null);
  };

  return (
    <div className="space-y-5">
      <Card
        title="Buses"
        subtitle={`${data.buses.length} vehicle${data.buses.length === 1 ? '' : 's'} in the fleet · ${totalSeats} seats total`}
        actions={<Button size="sm" onClick={() => open({ number: '', capacity: '40' })}><Plus size={15} /> Add bus</Button>}
      >
        <div className="relative mb-4 max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search bus number" value={q} onChange={e => setQ(e.target.value)} aria-label="Search buses" />
        </div>

        {!shown.length ? (
          <EmptyState
            icon={<BusIcon size={20} />}
            title={data.buses.length ? 'No buses match your search' : 'No buses yet'}
            description={data.buses.length ? 'Try a different bus number.' : 'Add the vehicles in your fleet so trips can be scheduled to them.'}
            action={data.buses.length
              ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button>
              : <Button size="sm" onClick={() => open({ number: '', capacity: '40' })}><Plus size={14} /> Add bus</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                  <th className="py-2.5 pr-3">Bus number</th>
                  <th className="pr-3">Capacity</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(b => (
                  <tr key={b.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 dark:border-white/[0.05] dark:hover:bg-white/[0.02]">
                    <td className="py-3 pr-3">
                      <span className="flex items-center gap-2.5 font-semibold text-navy-900 dark:text-white">
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-brand-600 dark:bg-blue-500/15 dark:text-blue-300"><BusIcon size={15} /></span>
                        {b.number}
                      </span>
                    </td>
                    <td className="pr-3 text-slate-600 dark:text-slate-300"><Badge tone="slate">{b.capacity} seats</Badge></td>
                    <td className="text-right">
                      <Button size="sm" variant="ghost" title="Edit bus" aria-label={`Edit ${b.number}`}
                        onClick={() => open({ id: b.id, number: b.number, capacity: String(b.capacity) })}><Pencil size={14} /></Button>
                      <Button size="sm" variant="ghost" title="Delete bus" aria-label={`Delete ${b.number}`}
                        onClick={() => setBusToDelete(b)}><Trash2 size={14} className="text-rose-500" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modal} title={form.id ? 'Edit bus' : 'Add bus'} subtitle="Bus numbers identify vehicles on the live map and trip reports." onClose={() => setModal(false)}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Bus number">
            <Input value={form.number} onChange={e => setForm({ ...form, number: e.target.value })} placeholder="SR-14" maxLength={40} autoFocus />
          </Field>
          <Field label="Capacity" hint="Number of seats, 1–120.">
            <Input type="number" min={1} max={120} value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} />
          </Field>
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save bus'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(busToDelete)}
        title="Delete this bus?"
        description={busToDelete
          ? `Bus "${busToDelete.number}" will be removed from the fleet. Buses referenced by existing trips cannot be deleted until those trips are removed.`
          : ''}
        confirmLabel="Delete bus"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setBusToDelete(null)}
      />
    </div>
  );
}

/* --------------------------------- Drivers -------------------------------- */

export function Drivers() {
  const { data, saveDriver } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ id: '', license_no: '', phone: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = q.trim().toLowerCase();
  const shown = data.drivers.filter(d =>
    !query || d.full_name.toLowerCase().includes(query) || d.license_no.toLowerCase().includes(query));
  const candidates = data.profiles.filter(p =>
    p.role !== 'admin' && (!data.drivers.some(d => d.id === p.id) || p.id === form.id));

  const open = (next: { id: string; license_no: string; phone: string }) => {
    setForm(next);
    setError(null);
    setModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id) return setError('Select an account to register as a driver.');
    if (form.license_no.trim().length < 3) return setError('Enter a valid licence number (at least 3 characters).');
    setSaving(true);
    const ok = await saveDriver({ id: form.id, license_no: form.license_no.trim(), phone: form.phone.trim() || null });
    setSaving(false);
    if (ok) {
      setModal(false);
      setError(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card
        title="Drivers"
        subtitle={`${data.drivers.length} account-linked driver${data.drivers.length === 1 ? '' : 's'}`}
        actions={
          <Button size="sm" onClick={() => open({ id: candidates[0]?.id ?? '', license_no: '', phone: '' })}>
            <Plus size={15} /> Register driver
          </Button>
        }
      >
        <div className="relative mb-4 max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search name or licence" value={q} onChange={e => setQ(e.target.value)} aria-label="Search drivers" />
        </div>

        {!shown.length ? (
          <EmptyState
            icon={<UserCog size={20} />}
            title={data.drivers.length ? 'No drivers match your search' : 'No drivers registered'}
            description={data.drivers.length
              ? 'Try a different name or licence number.'
              : 'Register an existing account as a driver to assign trips and start live tracking.'}
            action={data.drivers.length
              ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button>
              : <Button size="sm" onClick={() => open({ id: candidates[0]?.id ?? '', license_no: '', phone: '' })}><Plus size={14} /> Register driver</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                  <th className="py-2.5 pr-3">Driver</th>
                  <th className="pr-3">Licence</th>
                  <th className="pr-3">Phone</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(d => (
                  <tr key={d.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 dark:border-white/[0.05] dark:hover:bg-white/[0.02]">
                    <td className="py-3 pr-3">
                      <span className="flex items-center gap-2.5 font-semibold text-navy-900 dark:text-white">
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-indigo-600 text-[11px] font-bold text-white shadow-sm">{initials(d.full_name)}</span>
                        {d.full_name}
                      </span>
                    </td>
                    <td className="pr-3 font-mono text-xs text-slate-600 dark:text-slate-300">{d.license_no}</td>
                    <td className="pr-3 text-slate-600 dark:text-slate-300">{d.phone ?? '—'}</td>
                    <td className="text-right">
                      <Button size="sm" variant="ghost" title="Edit driver" aria-label={`Edit ${d.full_name}`}
                        onClick={() => open({ id: d.id, license_no: d.license_no, phone: d.phone ?? '' })}><Pencil size={14} /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!candidates.length && (
          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            Every eligible account is already a driver. To add another, the person first creates an account from the sign-in screen, then you register that account here.
          </p>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Registering a driver elevates the account through the <code className="font-mono">assign_driver_role</code> database function and creates their driver record. Editing a driver keeps their account unchanged.
        </p>
      </Card>

      <Modal open={modal} title={form.id && data.drivers.some(d => d.id === form.id) ? 'Edit driver' : 'Register driver'}
        subtitle="Drivers can start only the trips assigned to their account." onClose={() => setModal(false)}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {!candidates.length && (
            <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
              No unassigned accounts are available. Ask the driver to create an account from the sign-in screen first.
            </p>
          )}
          <Field label="Driver account" hint={form.id ? 'The linked account cannot be changed.' : 'Choose an existing parent or driver account to elevate.'}>
            <Select disabled={Boolean(form.id)} value={form.id} onChange={e => setForm({ ...form, id: e.target.value })}>
              <option value="">Select an account…</option>
              {candidates.map(p => (
                <option key={p.id} value={p.id}>{p.full_name} · {p.role === 'driver' ? 'Driver' : 'Parent account'}</option>
              ))}
            </Select>
          </Field>
          <Field label="Licence number">
            <Input value={form.license_no} onChange={e => setForm({ ...form, license_no: e.target.value })} placeholder="DL-2024-12345" maxLength={60} />
          </Field>
          <Field label="Phone" hint="Optional — used for contact only.">
            <Input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+91-9000000000" maxLength={30} />
          </Field>
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" disabled={!form.id || saving}>{saving ? 'Saving…' : 'Save driver'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* -------------------------------- Students -------------------------------- */

type StudentForm = { id?: string; full_name: string; parent_id: string; stop_id: string; grade: string };

export function Students() {
  const { data, saveStudent, deleteStudent } = useApp();
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<StudentForm>({ full_name: '', parent_id: '', stop_id: '', grade: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const parents = data.profiles.filter(p => p.role === 'parent');
  const routesWithStops = data.routes.filter(r => r.stops.length > 0);
  const allStops = data.routes.flatMap(r => r.stops);
  const stopLabel = (id: string | null) => allStops.find(x => x.id === id)?.name;
  const parentName = (id: string) => data.profiles.find(p => p.id === id)?.full_name ?? '—';

  const query = q.trim().toLowerCase();
  const shown = data.students.filter(s =>
    !query
    || s.full_name.toLowerCase().includes(query)
    || (s.grade ?? '').toLowerCase().includes(query)
    || parentName(s.parent_id).toLowerCase().includes(query)
    || (stopLabel(s.stop_id) ?? '').toLowerCase().includes(query));

  const open = (next: StudentForm) => {
    setForm(next);
    setError(null);
    setModal(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) return setError('Enter the student’s full name.');
    if (!form.parent_id) return setError('Select a parent account.');
    setSaving(true);
    const ok = await saveStudent({
      id: form.id,
      full_name: form.full_name.trim(),
      parent_id: form.parent_id,
      stop_id: form.stop_id || null,
      grade: form.grade.trim() || null,
    });
    setSaving(false);
    if (ok) {
      setModal(false);
      setError(null);
    }
  };

  const confirmDelete = async () => {
    if (!studentToDelete) return;
    setDeleting(true);
    await deleteStudent(studentToDelete.id);
    setDeleting(false);
    setStudentToDelete(null);
  };

  return (
    <div className="space-y-5">
      <Card
        title="Students"
        subtitle={`${data.students.length} student${data.students.length === 1 ? '' : 's'} linked to parent accounts`}
        actions={
          <Button size="sm" disabled={!parents.length} title={!parents.length ? 'A parent account is required first' : undefined}
            onClick={() => open({ full_name: '', parent_id: parents[0]?.id ?? '', stop_id: '', grade: '' })}>
            <Plus size={15} /> Add student
          </Button>
        }
      >
        <div className="relative mb-4 max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Search student, grade, parent or stop" value={q} onChange={e => setQ(e.target.value)} aria-label="Search students" />
        </div>

        {!parents.length && (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            No parent accounts exist yet. A parent must create an account from the sign-in screen before you can add a student.
          </p>
        )}

        {!shown.length ? (
          <EmptyState
            title={data.students.length ? 'No students match your search' : 'No students yet'}
            description={data.students.length
              ? 'Try a different name, grade, parent or stop.'
              : 'Add students, link them to a parent account and assign their pickup stop.'}
            action={data.students.length
              ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button>
              : parents.length
                ? <Button size="sm" onClick={() => open({ full_name: '', parent_id: parents[0]?.id ?? '', stop_id: '', grade: '' })}><Plus size={14} /> Add student</Button>
                : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.07]">
                  <th className="py-2.5 pr-3">Student</th>
                  <th className="pr-3">Grade</th>
                  <th className="pr-3">Pickup stop</th>
                  <th className="pr-3">Parent</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(s => {
                  const stop = allStops.find(x => x.id === s.stop_id);
                  const stopRoute = stop ? data.routes.find(r => r.id === stop.route_id) : undefined;
                  return (
                    <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60 dark:border-white/[0.05] dark:hover:bg-white/[0.02]">
                      <td className="py-3 pr-3">
                        <span className="flex items-center gap-2.5 font-semibold text-navy-900 dark:text-white">
                          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-[11px] font-bold text-white shadow-sm">{initials(s.full_name)}</span>
                          {s.full_name}
                        </span>
                      </td>
                      <td className="pr-3 text-slate-600 dark:text-slate-300">{s.grade ?? '—'}</td>
                      <td className="pr-3">
                        {stop ? (
                          <>
                            <span className="font-medium text-slate-700 dark:text-slate-200">{stop.name}</span>
                            <span className="ml-1.5 text-[10px] text-slate-400">{stopRoute?.name}</span>
                          </>
                        ) : <Badge tone="slate">Unassigned</Badge>}
                      </td>
                      <td className="pr-3 text-slate-600 dark:text-slate-300">{parentName(s.parent_id)}</td>
                      <td className="text-right">
                        <Button size="sm" variant="ghost" title="Edit student" aria-label={`Edit ${s.full_name}`}
                          onClick={() => open({ id: s.id, full_name: s.full_name, parent_id: s.parent_id, stop_id: s.stop_id ?? '', grade: s.grade ?? '' })}>
                          <Pencil size={14} />
                        </Button>
                        <Button size="sm" variant="ghost" title="Delete student" aria-label={`Delete ${s.full_name}`}
                          onClick={() => setStudentToDelete(s)}><Trash2 size={14} className="text-rose-500" /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modal} title={form.id ? 'Edit student' : 'Add student'} subtitle="Students are visible to their linked parent and on trips along their pickup stop's route." onClose={() => setModal(false)}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Full name">
            <Input value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} placeholder="Ananya Sharma" maxLength={80} autoFocus />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Grade" hint="Optional, e.g. Grade 4.">
              <Input value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} placeholder="Grade 4" maxLength={30} />
            </Field>
            <Field label="Parent">
              <Select value={form.parent_id} onChange={e => setForm({ ...form, parent_id: e.target.value })}>
                <option value="">Select parent…</option>
                {parents.map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Pickup stop" hint="Leave unassigned until the school confirms the stop.">
            <Select value={form.stop_id} onChange={e => setForm({ ...form, stop_id: e.target.value })}>
              <option value="">Unassigned</option>
              {form.stop_id && !stopLabel(form.stop_id) && <option value={form.stop_id}>Current stop (not in your routes)</option>}
              {routesWithStops.map(r => (
                <optgroup key={r.id} label={r.name}>
                  {r.stops.map(s => <option key={s.id} value={s.id}>{s.seq}. {s.name}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save student'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(studentToDelete)}
        title="Remove this student?"
        description={studentToDelete
          ? `"${studentToDelete.full_name}" will be unlinked from their parent account and pickup stop. If the student has trip check-in history, the removal may be blocked until that history is cleared.`
          : ''}
        confirmLabel="Remove student"
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setStudentToDelete(null)}
      />
    </div>
  );
}
