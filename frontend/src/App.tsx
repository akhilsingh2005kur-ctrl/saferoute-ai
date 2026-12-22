import { lazy, Suspense, useState } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import Layout from './components/Layout';
import type { PageId } from './components/Layout';
import Login from './components/Login';
import { DashboardSkeleton, ToastBanner } from './components/ui';
import ParentPreview from './apps/ParentPreview';
import DriverPreview from './apps/DriverPreview';

const Overview = lazy(() => import('./pages/Overview'));
const Fleet = lazy(() => import('./pages/Fleet'));
const Routes = lazy(() => import('./pages/Routes'));
const Trips = lazy(() => import('./pages/Trips'));
const Incidents = lazy(() => import('./pages/Incidents'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Reports = lazy(() => import('./pages/Reports'));
const Buses = lazy(() => import('./pages/Manage').then(m => ({ default: m.Buses })));
const Drivers = lazy(() => import('./pages/Manage').then(m => ({ default: m.Drivers })));
const Students = lazy(() => import('./pages/Manage').then(m => ({ default: m.Students })));
const Settings = lazy(() => import('./pages/Settings'));

const PAGES: Record<PageId, React.LazyExoticComponent<React.ComponentType>> = {
  overview: Overview, fleet: Fleet, routes: Routes, trips: Trips,
  incidents: Incidents, notifications: Notifications, reports: Reports,
  buses: Buses, drivers: Drivers, students: Students, settings: Settings,
};

function Workspace() {
  const { session, loading, toast, error } = useApp();
  const [page, setPage] = useState<PageId>('overview');

  if (loading) return <div className="min-h-screen bg-slate-50 dark:bg-navy-950 p-8"><DashboardSkeleton /></div>;
  if (!session) return <><Login /><ToastBanner toast={toast} error={error} /></>;

  const Page = PAGES[page];
  return <>
    <Layout page={page} setPage={setPage}>
      {session.role === 'admin'
        ? <Suspense fallback={<DashboardSkeleton />}><Page /></Suspense>
        : session.role === 'parent' ? <ParentPreview /> : <DriverPreview />}
    </Layout>
    <ToastBanner toast={toast} error={error} />
  </>;
}

export default function App() {
  return <AppProvider><Workspace /></AppProvider>;
}
