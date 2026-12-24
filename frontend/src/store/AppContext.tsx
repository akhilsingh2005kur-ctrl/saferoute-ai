import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AppNotification, Bus, Point, Priority, RouteStop, Session, Snapshot, StudentStatus,
} from '../types';
import { EMPTY, api } from '../services/api';
import type { SaveRouteInput, ScheduleTripInput } from '../services/api';
import { supabase } from '../lib/supabase';
import { friendlyError } from '../lib/errors';

type ToastTone = 'info' | 'success' | 'error';
type Toast = { id: number; text: string; tone: ToastTone };

type SaveStudentInput = { id?: string; parent_id: string; stop_id: string | null; full_name: string; grade: string | null };

type ContextValue = {
  session: Session | null;
  data: Snapshot;
  loading: boolean;
  error: string | null;
  toast: Toast | null;
  notify: (text: string, tone?: ToastTone) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  recovering: boolean;

  activeTrip: Snapshot['trips'][number] | undefined;
  activeTrips: Snapshot['trips'];
  focusTrip: (tripId: string | null) => void;
  currentPosition: Point | null;
  currentDeviation: number;
  etaMinutes: number | null;
  lastPingAt: string | null;

  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  refresh: () => Promise<void>;

  scheduleTrip: (input: ScheduleTripInput) => Promise<boolean>;
  startTrip: (tripId: string) => Promise<boolean>;
  endTrip: (tripId: string) => Promise<boolean>;
  pushLocation: (tripId: string, point: Point, deviationM: number, etaMinutes: number) => Promise<boolean>;
  setStudentStatus: (tripId: string, studentId: string, status: StudentStatus) => Promise<boolean>;
  reportIncident: (description: string, tripId?: string | null) => Promise<boolean>;
  reviewIncident: (id: string, priority: Priority, reviewed: boolean) => Promise<boolean>;
  sendAnnouncement: (title: string, message: string, userId?: string, kind?: AppNotification['kind']) => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<boolean>;
  markAllNotificationsRead: () => Promise<boolean>;

  saveBus: (bus: Omit<Bus, 'id'> & { id?: string }) => Promise<boolean>;
  deleteBus: (id: string) => Promise<boolean>;
  saveStudent: (student: SaveStudentInput) => Promise<boolean>;
  deleteStudent: (id: string) => Promise<boolean>;
  saveRoute: (route: SaveRouteInput) => Promise<boolean>;
  saveStop: (stop: Omit<RouteStop, 'id'> & { id?: string }) => Promise<boolean>;
  deleteStop: (id: string) => Promise<boolean>;
  saveDriver: (driver: { id: string; license_no: string; phone: string | null }) => Promise<boolean>;
};

const Ctx = createContext<ContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [focusedTripId, setFocusedTripId] = useState<string | null>(null);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('saferoute-theme') === 'dark'; } catch { return false; }
  });

  const sessionRef = useRef<Session | null>(null);
  const recoveringRef = useRef(false);
  const loadSeq = useRef(0);
  const toastTimer = useRef<number | null>(null);

  const applySession = useCallback((next: Session | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const notify = useCallback((text: string, tone: ToastTone = 'info') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  /** Refetches the full RLS-scoped snapshot. Only the newest request may write state. */
  const refresh = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const snapshot = await api.load();
      if (seq !== loadSeq.current) return;
      setData(snapshot);
      setError(null);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(friendlyError(e, 'Could not load live data. Please retry.'));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('saferoute-theme', dark ? 'dark' : 'light'); } catch { /* storage unavailable */ }
  }, [dark]);

  useEffect(() => {
    let alive = true;
    let timer: number | null = null;

    // Realtime events arrive in bursts (e.g. a GPS ping also updates trips and incidents).
    const scheduleRefresh = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        if (alive && sessionRef.current) void refresh();
      }, 200);
    };

    (async () => {
      try {
        const s = await api.getSession();
        if (!alive) return;
        if (s) { applySession(s); await refresh(); }
        else setLoading(false);
      } catch (e) {
        if (!alive) return;
        setError(friendlyError(e, 'Could not restore your session.'));
        setLoading(false);
      }
    })();

    const unsub = api.subscribe(scheduleRefresh);

    let authSub: { unsubscribe: () => void } | undefined;
    if (supabase) {
      const { data: authData } = supabase.auth.onAuthStateChange((event, s) => {
        if (event === 'PASSWORD_RECOVERY') {
          recoveringRef.current = true;
          setRecovering(true);
          return;
        }
        if (event === 'SIGNED_OUT') {
          if (sessionRef.current) {
            applySession(null);
            setData(EMPTY);
            setLoading(false);
          }
          return;
        }
        if (!s?.user) return;
        // Defer Supabase calls out of the auth callback (recommended by supabase-js).
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          window.setTimeout(() => {
            if (!alive || recoveringRef.current) return;
            if (sessionRef.current?.userId === s.user.id) return;
            void (async () => {
              try {
                const next = await api.getSession();
                if (!alive || !next) return;
                applySession(next);
                setLoading(true);
                await refresh();
              } catch (e) {
                if (!alive) return;
                setError(friendlyError(e, 'Could not load your profile.'));
                setLoading(false);
              }
            })();
          }, 0);
        }
      });
      authSub = authData.subscription;
    }

    // Safety net if the realtime socket drops: refresh once a minute while the tab is visible.
    const poll = window.setInterval(() => {
      if (alive && sessionRef.current && document.visibilityState === 'visible') scheduleRefresh();
    }, 60_000);

    return () => {
      alive = false;
      if (timer !== null) window.clearTimeout(timer);
      window.clearInterval(poll);
      unsub();
      authSub?.unsubscribe();
    };
  }, [applySession, refresh]);

  const activeTrips = useMemo(() => data.trips.filter(t => t.status === 'active'), [data.trips]);
  const activeTrip = activeTrips.find(t => t.id === focusedTripId) ?? activeTrips[0];
  const latestLocation = useMemo(() => {
    if (!activeTrip) return null;
    let latest = null;
    for (const l of data.locations) {
      if (l.trip_id !== activeTrip.id) continue;
      if (!latest || new Date(l.recorded_at).getTime() > new Date(latest.recorded_at).getTime()) latest = l;
    }
    return latest;
  }, [data.locations, activeTrip]);

  // Never invent a bus position: before the first GPS ping the position is null.
  const currentPosition: Point | null = latestLocation
    ? { lat: latestLocation.lat, lng: latestLocation.lng }
    : null;
  const currentDeviation = latestLocation?.deviation_m ?? 0;
  const etaMinutes = activeTrip?.eta_minutes ?? null;
  const lastPingAt = latestLocation?.recorded_at ?? null;

  const guard = useCallback(async (fn: () => Promise<unknown>, ok?: string): Promise<boolean> => {
    try {
      await fn();
      await refresh();
      if (ok) notify(ok, 'success');
      return true;
    } catch (e) {
      notify(friendlyError(e), 'error');
      return false;
    }
  }, [notify, refresh]);

  const value: ContextValue = {
    session, data, loading, error, toast, notify, dark, setDark, recovering,
    activeTrip, activeTrips, focusTrip: setFocusedTripId, currentPosition, currentDeviation, etaMinutes, lastPingAt,

    signIn: async (email, password) => {
      const s = await api.signIn(email, password);
      applySession(s);
      setLoading(true);
      await refresh();
    },
    signUp: async (email, password, fullName) => {
      const hasSession = await api.signUp(email, password, fullName);
      if (hasSession) {
        const s = await api.getSession();
        if (s) {
          applySession(s);
          setLoading(true);
          await refresh();
        }
      }
      return hasSession;
    },
    signOut: async () => {
      try { await api.signOut(); } catch { /* local session is cleared regardless */ }
      recoveringRef.current = false;
      setRecovering(false);
      applySession(null);
      setData(EMPTY);
      setLoading(false);
      setError(null);
    },
    resetPassword: (email) => api.resetPassword(email),
    updatePassword: async (password) => {
      await api.updatePassword(password);
      const s = await api.getSession();
      if (s) {
        applySession(s);
        setLoading(true);
        await refresh();
      }
      recoveringRef.current = false;
      setRecovering(false);
      notify('Password updated. You are signed in.', 'success');
    },
    refresh,

    scheduleTrip: (input) => guard(() => api.scheduleTrip(input), 'Trip scheduled'),
    startTrip: (tripId) => guard(() => api.startTrip(tripId), 'Trip started — drive safely'),
    endTrip: (tripId) => guard(() => api.endTrip(tripId), 'Trip completed'),
    pushLocation: (tripId, point, deviationM, etaMinutes) =>
      guard(() => api.pushLocation(tripId, point, deviationM, etaMinutes)),
    setStudentStatus: (tripId, studentId, status) => guard(
      () => api.setStudentStatus(tripId, studentId, status),
      status === 'on_board' ? 'Marked as picked up' : status === 'dropped' ? 'Marked as dropped off' : status === 'absent' ? 'Marked absent' : 'Status updated',
    ),
    reportIncident: (description, tripId) => {
      const targetTrip = tripId === undefined ? activeTrip?.id ?? null : tripId;
      return guard(async () => {
        if (!sessionRef.current) throw new Error('You are not signed in.');
        await api.reportIncident({ tripId: targetTrip, reportedBy: sessionRef.current.userId, description });
      }, /^sos/i.test(description) ? 'SOS alert sent to administrators' : 'Incident reported and triaged');
    },
    reviewIncident: (id, priority, reviewed) => guard(
      () => api.reviewIncident(id, priority, reviewed),
      reviewed ? 'Incident marked as reviewed' : 'Incident reopened',
    ),
    sendAnnouncement: (title, message, userId, kind) => guard(async () => {
      const target = userId ?? sessionRef.current?.userId;
      if (!target) throw new Error('Choose a recipient.');
      await api.sendNotification({
        userId: target, title, message,
        kind: kind ?? (/sos/i.test(title) ? 'sos' : 'info'),
      });
    }, 'Notification sent'),
    markNotificationRead: (id) => guard(() => api.markNotificationRead(id)),
    markAllNotificationsRead: () => guard(() => api.markAllNotificationsRead(), 'All notifications marked as read'),

    saveBus: (bus) => guard(() => api.saveBus(bus), 'Bus saved'),
    deleteBus: (id) => guard(() => api.deleteBus(id), 'Bus removed'),
    saveStudent: (student) => guard(() => api.saveStudent(student), 'Student saved'),
    deleteStudent: (id) => guard(() => api.deleteStudent(id), 'Student removed'),
    saveRoute: (route) => guard(() => api.saveRoute(route), 'Route saved'),
    saveStop: (stop) => guard(() => api.saveStop(stop), 'Stop saved'),
    deleteStop: (id) => guard(() => api.deleteStop(id), 'Stop removed'),
    saveDriver: (driver) => guard(() => api.saveDriver(driver), 'Driver saved'),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): ContextValue {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp must be used inside AppProvider');
  return c;
}
