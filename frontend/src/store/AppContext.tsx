import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AppNotification, Bus, Incident, Point, Priority, RouteStop, Session,
  Snapshot, StudentStatus, Trip,
} from '../types';
import { EMPTY, api } from '../services/api';
import { supabase } from '../lib/supabase';

type Toast = { id: number; text: string; tone: 'info' | 'success' | 'error' };

type ContextValue = {
  session: Session | null;
  data: Snapshot;
  loading: boolean;
  error: string | null;
  toast: Toast | null;
  notify: (text: string, tone?: Toast['tone']) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  activeTrip: Trip | undefined;
  currentPosition: Point | null;
  currentDeviation: number;
  etaMinutes: number | null;

  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;

  scheduleTrip: (input: { routeId: string; busId: string; driverId: string; scheduledAt: string }) => Promise<void>;
  startTrip: (tripId: string) => Promise<void>;
  endTrip: (tripId: string) => Promise<void>;
  pushLocation: (tripId: string, point: Point, deviationM: number, etaMinutes: number) => Promise<void>;
  setStudentStatus: (tripId: string, studentId: string, status: StudentStatus) => Promise<void>;
  reportIncident: (description: string, tripId?: string | null) => Promise<void>;
  reviewIncident: (id: string, priority: Priority, reviewed: boolean) => Promise<void>;
  sendAnnouncement: (title: string, message: string, userId?: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  saveBus: (bus: Omit<Bus, 'id'> & { id?: string }) => Promise<void>;
  deleteBus: (id: string) => Promise<void>;
  saveStudent: (student: { id?: string; parent_id: string; stop_id: string | null; full_name: string; grade: string | null }) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  saveRoute: (route: { id?: string; name: string; deviation_threshold_m: number; average_duration_min: number }) => Promise<void>;
  saveStop: (stop: Omit<RouteStop, 'id'> & { id?: string }) => Promise<void>;
  deleteStop: (id: string) => Promise<void>;
  saveDriver: (driver: { id: string; license_no: string; phone: string | null }) => Promise<void>;
};

const Ctx = createContext<ContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [dark, setDark] = useState(() => localStorage.getItem('saferoute-theme') === 'dark');
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((text: string, tone: Toast['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const refresh = useCallback(async () => {
    try { setData(await api.load()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Failed to load data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('saferoute-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const s = await api.getSession();
        if (!alive) return;
        setSession(s);
        if (s) await refresh();
        else setLoading(false);
      } catch (e) { if (alive) { setError(String(e)); setLoading(false); } }
    })();
    const unsub = api.subscribe(() => { void refresh(); });
    if (supabase) {
      const { data: authSub } = supabase.auth.onAuthStateChange((_event, s) => {
        if (!s) { setSession(null); setData(EMPTY); }
        else {
          void api.getSession().then(setSession);
          void refresh();
        }
      });
      return () => { alive = false; unsub(); authSub.subscription.unsubscribe(); };
    }
    return () => { alive = false; unsub(); };
  }, [refresh]);

  const activeTrip = useMemo(() => data.trips.find(t => t.status === 'active'), [data.trips]);
  const activeRoute = useMemo(
    () => data.routes.find(r => r.id === activeTrip?.route_id),
    [data.routes, activeTrip],
  );
  const tripLocations = useMemo(
    () => data.locations.filter(l => l.trip_id === activeTrip?.id).sort((a, b) =>
      new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()),
    [data.locations, activeTrip],
  );

  const currentPosition: Point | null = tripLocations.length
    ? { lat: tripLocations[tripLocations.length - 1].lat, lng: tripLocations[tripLocations.length - 1].lng }
    : activeRoute?.stops[0] ? { lat: activeRoute.stops[0].lat, lng: activeRoute.stops[0].lng } : null;
  const currentDeviation = tripLocations.length ? tripLocations[tripLocations.length - 1].deviation_m : 0;
  const etaMinutes = activeTrip?.eta_minutes ?? null;

  const guard = async (fn: () => Promise<void>, ok?: string) => {
    try { await fn(); await refresh(); if (ok) notify(ok, 'success'); setError(null); }
    catch (e) { const m = e instanceof Error ? e.message : String(e); setError(m); notify(m, 'error'); throw e; }
  };

  const value: ContextValue = {
    session, data, loading, error, toast, notify, dark, setDark,
    activeTrip, currentPosition, currentDeviation, etaMinutes,
    signIn: async (email, password) => { const s = await api.signIn(email, password); setSession(s); await refresh(); },
    signUp: (email, password, fullName) => api.signUp(email, password, fullName),
    signOut: async () => { await api.signOut(); setSession(null); setData(EMPTY); },
    refresh,
    scheduleTrip: (input) => guard(() => api.scheduleTrip(input), 'Trip scheduled'),
    startTrip: (tripId) => guard(() => api.startTrip(tripId), 'Trip started'),
    endTrip: (id) => guard(() => api.endTrip(id), 'Trip completed'),
    pushLocation: (tripId, point, deviationM, etaMinutes) => guard(() => api.pushLocation(tripId, point, deviationM, etaMinutes)),
    setStudentStatus: (tripId, studentId, status) => guard(() => api.setStudentStatus(tripId, studentId, status)),
    reportIncident: (description, tripId) => guard(async () => {
      if (!session) throw new Error('Not authenticated');
      await api.reportIncident({ tripId: tripId ?? activeTrip?.id ?? null, reportedBy: session.userId, description });
    }, 'Incident reported and classified'),
    reviewIncident: (id, priority, reviewed) => guard(() => api.reviewIncident(id, priority, reviewed)),
    sendAnnouncement: (title, message, userId) => guard(async () => {
      const target = userId ?? session?.userId;
      if (!target) throw new Error('No recipient');
      const kind: AppNotification['kind'] = title.toLowerCase().includes('sos') ? 'sos' : 'info';
      await api.sendNotification({ userId: target, title, message, kind });
    }, 'Notification sent'),
    markNotificationRead: (id) => guard(() => api.markNotificationRead(id)),
    saveBus: (b) => guard(() => api.saveBus(b), 'Bus saved'),
    deleteBus: (id) => guard(() => api.deleteBus(id), 'Bus removed'),
    saveStudent: (s) => guard(() => api.saveStudent(s), 'Student saved'),
    deleteStudent: (id) => guard(() => api.deleteStudent(id), 'Student removed'),
    saveRoute: (r) => guard(() => api.saveRoute(r), 'Route saved'),
    saveStop: (s) => guard(() => api.saveStop(s), 'Stop saved'),
    deleteStop: (id) => guard(() => api.deleteStop(id), 'Stop removed'),
    saveDriver: (d) => guard(() => api.saveDriver(d), 'Driver saved'),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): ContextValue {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp must be used inside AppProvider');
  return c;
}

export type { Incident };
