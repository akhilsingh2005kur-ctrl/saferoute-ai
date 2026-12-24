import { Component, lazy, Suspense, useState } from 'react';
import type { ComponentType, ErrorInfo, LazyExoticComponent, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './store/AppContext';
import Layout from './components/Layout';
import type { PageId } from './components/Layout';
import Login, { PasswordRecovery } from './components/Login';
import { Button, DashboardSkeleton, SplashScreen, ToastBanner } from './components/ui';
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

type PageProps = { onNavigate: (page: PageId) => void };

const PAGES: Record<PageId, LazyExoticComponent<ComponentType<PageProps>>> = {
  overview: Overview, fleet: Fleet, routes: Routes, trips: Trips,
  incidents: Incidents, notifications: Notifications, reports: Reports,
  buses: Buses, drivers: Drivers, students: Students, settings: Settings,
};

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SafeRoute UI error', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app-bg grid min-h-screen place-items-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-soft dark:border-white/10 dark:bg-navy-900">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <AlertTriangle size={22} />
          </span>
          <h1 className="font-display mt-4 text-xl font-extrabold tracking-tight text-navy-900 dark:text-white">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            The dashboard hit an unexpected error. Your data is safe in Supabase — reload to continue.
          </p>
          {this.state.error.message && (
            <pre className="mt-3 max-h-24 overflow-auto rounded-xl bg-slate-50 p-3 text-left text-[11px] text-slate-500 scrollbar-thin dark:bg-navy-950/60 dark:text-slate-400">
              {this.state.error.message}
            </pre>
          )}
          <Button className="mt-5 w-full" onClick={() => window.location.reload()}>
            <RefreshCw size={15} /> Reload dashboard
          </Button>
        </div>
      </div>
    );
  }
}

function Workspace() {
  const { session, loading, toast, error, recovering } = useApp();
  const [page, setPage] = useState<PageId>('overview');

  if (recovering) {
    return (
      <>
        <PasswordRecovery />
        <ToastBanner toast={toast} error={error} />
      </>
    );
  }
  if (loading) {
    return <SplashScreen label={session ? 'Loading live workspace' : 'Restoring your session'} />;
  }
  if (!session) {
    return (
      <>
        <Login />
        <ToastBanner toast={toast} error={error} />
      </>
    );
  }

  const Page = PAGES[page];
  return (
    <>
      <Layout page={page} setPage={setPage}>
        {session.role === 'admin' ? (
          <Suspense fallback={<DashboardSkeleton />}>
            <Page onNavigate={setPage} />
          </Suspense>
        ) : session.role === 'parent' ? (
          <ParentPreview />
        ) : (
          <DriverPreview />
        )}
      </Layout>
      <ToastBanner toast={toast} error={error} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <Workspace />
      </AppProvider>
    </ErrorBoundary>
  );
}
