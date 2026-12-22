import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Button, Card, EmptyState, dateTime } from '../components/ui';
import { busOfTrip, driverOfTrip, durationMinutes, routeOfTrip, tripBoardCount } from '../lib/selectors';

export default function Reports() {
  const { data } = useApp();
  const completed = data.trips.filter(t => t.status === 'completed');
  const rows = completed.map(t => ({
    date: dateTime(t.started_at),
    route: routeOfTrip(data, t)?.name ?? '—',
    bus: busOfTrip(data, t)?.number ?? '—',
    driver: driverOfTrip(data, t)?.full_name ?? '—',
    boarded: tripBoardCount(data, t.id),
    duration: durationMinutes(t) ?? 0,
    incidents: data.incidents.filter(i => i.trip_id === t.id).length,
  }));
  const avg = rows.length ? Math.round((rows.reduce((a, r) => a + r.duration, 0) / rows.length) * 10) / 10 : 0;
  const totalIncidents = data.incidents.length;
  const avgPerTrip = rows.length ? Math.round((totalIncidents / rows.length) * 100) / 100 : 0;
  const chart = rows.slice(0, 10).reverse().map((r, i) => ({ name: `Trip ${i + 1}`, minutes: r.duration, boarded: r.boarded }));

  const download = () => {
    const header = ['Date', 'Route', 'Bus', 'Driver', 'Boarded', 'Duration (min)', 'Incidents'];
    const csv = [header, ...rows.map(r => [r.date, r.route, r.bus, r.driver, r.boarded, r.duration, r.incidents])]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'saferoute-trip-report.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-3 gap-4">
        {[['Completed trips', completed.length], ['Average duration', `${avg} min`], ['Incidents / trip', avgPerTrip]].map(([k, v]) =>
          <div key={k} className="rounded-2xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-700 p-5 shadow-card">
            <p className="text-xs text-slate-500">{k}</p><p className="text-2xl font-bold mt-2">{v}</p>
          </div>)}
      </div>

      <Card title="Performance Analytics" subtitle="Trip duration and students boarded">
        {!chart.length ? <EmptyState title="No completed trips yet" description="Complete a trip to generate historical performance data." /> :
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b833" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis width={32} tick={{ fontSize: 11 }} />
              <Tooltip /><Legend />
              <Bar dataKey="minutes" name="Duration (min)" fill="#2563eb" radius={[6, 6, 0, 0]} />
              <Bar dataKey="boarded" name="Boarded" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>}
      </Card>

      <Card title="Historical Trip Reports" subtitle="Exportable trip records"
        actions={rows.length > 0 && <Button size="sm" onClick={download}><Download size={15} /> Export CSV</Button>}>
        {!rows.length ? <EmptyState title="No trip history" description="Completed trips will be listed here." /> :
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500 border-b border-slate-200 dark:border-navy-700">
              {['Date', 'Route', 'Bus', 'Driver', 'Boarded', 'Duration', 'Incidents'].map(h => <th key={h} className="py-2 pr-3">{h}</th>)}
            </tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-slate-100 dark:border-navy-800/60">
              <td className="py-3 pr-3 whitespace-nowrap">{r.date}</td><td className="pr-3">{r.route}</td><td className="pr-3">{r.bus}</td>
              <td className="pr-3">{r.driver}</td><td className="pr-3">{r.boarded}</td><td className="pr-3">{r.duration} min</td><td>{r.incidents}</td>
            </tr>)}</tbody>
          </table></div>}
      </Card>
    </div>
  );
}
