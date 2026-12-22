import type {
  AppNotification, Bus, Driver, Incident, Point, Priority, Profile, Role, Route,
  RouteStop, SampleDriver, SampleParent, SampleStudent, Session, Snapshot, Student,
  StudentStatus, Trip, TripLocation,
} from '../types';
import { config } from '../config';
import { supabase } from '../lib/supabase';
import { classifyIncident } from '../lib/ai';

const EMPTY: Snapshot = {
  profiles: [], buses: [], routes: [], students: [], drivers: [],
  sampleParents: [], sampleDrivers: [], sampleStudents: [], trips: [],
  locations: [], studentStatuses: [], incidents: [], notifications: [],
};

function throwIfError(result: { error: { message: string } | null }): void {
  if (result.error) throw result.error;
}

export interface DataService {
  getSession(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  signUp(email: string, password: string, fullName: string): Promise<void>;
  signOut(): Promise<void>;
  load(): Promise<Snapshot>;
  subscribe(onChange: () => void): () => void;

  scheduleTrip(input: { routeId: string; busId: string; driverId: string; scheduledAt: string }): Promise<void>;
  startTrip(tripId: string): Promise<void>;
  endTrip(tripId: string): Promise<void>;
  pushLocation(tripId: string, point: Point, deviationM: number, etaMinutes: number): Promise<void>;
  setStudentStatus(tripId: string, studentId: string, status: StudentStatus): Promise<void>;
  reportIncident(input: { tripId: string | null; reportedBy: string; description: string }): Promise<Incident>;
  reviewIncident(id: string, priority: Priority, reviewed: boolean): Promise<void>;
  sendNotification(input: { userId: string; title: string; message: string; kind: AppNotification['kind'] }): Promise<void>;
  markNotificationRead(id: string): Promise<void>;

  saveBus(bus: Omit<Bus, 'id'> & { id?: string }): Promise<void>;
  deleteBus(id: string): Promise<void>;
  saveStudent(student: Omit<Student, 'id'> & { id?: string }): Promise<void>;
  deleteStudent(id: string): Promise<void>;
  saveDriver(driver: { id: string; license_no: string; phone: string | null }): Promise<void>;
  saveRoute(route: { id?: string; name: string; deviation_threshold_m: number; average_duration_min: number }): Promise<void>;
  saveStop(stop: Omit<RouteStop, 'id'> & { id?: string }): Promise<void>;
  deleteStop(id: string): Promise<void>;
}

// ============================================================================
// Supabase service: live Auth, Postgres + RLS, Realtime, Edge Function AI.
// ============================================================================
class SupabaseService implements DataService {
  private db = supabase!;

  async getSession(): Promise<Session | null> {
    const { data } = await this.db.auth.getSession();
    if (!data.session) return null;
    const { data: profile, error } = await this.db.from('profiles').select('role, full_name').eq('id', data.session.user.id).single();
    if (error) throw error;
    if (!profile) throw new Error('Your SafeRoute profile is missing. Contact your administrator.');
    return {
      userId: data.session.user.id,
      email: data.session.user.email ?? '',
      role: profile.role as Role,
    };
  }

  async signIn(email: string, password: string): Promise<Session> {
    const { error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const session = await this.getSession();
    if (!session) throw new Error('Sign-in failed');
    return session;
  }

  async signUp(email: string, password: string, fullName: string): Promise<void> {
    const { error } = await this.db.auth.signUp({
      email, password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> { throwIfError(await this.db.auth.signOut()); }

  async load(): Promise<Snapshot> {
    const [profiles, buses, routes, stops, students, drivers, sampleParents, sampleDrivers, sampleStudents,
      trips, locations, studentStatuses, incidents, notifications] =
      await Promise.all([
        this.db.from('profiles').select('*'),
        this.db.from('buses').select('*'),
        this.db.from('routes').select('*'),
        this.db.from('route_stops').select('*').order('seq'),
        this.db.from('students').select('*'),
        this.db.from('drivers').select('id, license_no, phone, profiles(full_name)'),
        this.db.from('sample_roster_parents').select('*').order('id'),
        this.db.from('sample_roster_drivers').select('*').order('id'),
        this.db.from('sample_roster_students').select('*').order('full_name'),
        this.db.from('trips').select('*').order('created_at', { ascending: false }),
        this.db.from('trip_locations').select('*').order('recorded_at', { ascending: false }).limit(2000),
        this.db.from('student_trip_status').select('*'),
        this.db.from('incidents').select('*').order('created_at', { ascending: false }),
        this.db.from('notifications').select('*').order('created_at', { ascending: false }).limit(200),
      ]);
    const errors = [profiles, buses, routes, stops, students, drivers, sampleParents, sampleDrivers, sampleStudents,
      trips, locations, studentStatuses, incidents, notifications]
      .find(r => r.error)?.error;
    if (errors) throw errors;
    return {
      profiles: (profiles.data ?? []) as Profile[],
      buses: (buses.data ?? []) as Bus[],
      routes: ((routes.data ?? []) as Omit<Route, 'stops'>[]).map(r => ({
        ...r,
        stops: ((stops.data ?? []) as RouteStop[]).filter(s => s.route_id === r.id).sort((a, b) => a.seq - b.seq),
      })),
      students: (students.data ?? []) as Student[],
      drivers: ((drivers.data ?? []) as unknown as { id: string; license_no: string; phone: string | null; profiles: { full_name: string } | null }[])
        .map(d => ({ id: d.id, license_no: d.license_no, phone: d.phone, full_name: d.profiles?.full_name ?? 'Driver' })),
      sampleParents: (sampleParents.data ?? []) as SampleParent[],
      sampleDrivers: (sampleDrivers.data ?? []) as SampleDriver[],
      sampleStudents: (sampleStudents.data ?? []) as SampleStudent[],
      trips: (trips.data ?? []) as Trip[],
      locations: ((locations.data ?? []) as TripLocation[]).reverse(),
      studentStatuses: (studentStatuses.data ?? []) as Snapshot['studentStatuses'],
      incidents: (incidents.data ?? []) as Incident[],
      notifications: (notifications.data ?? []) as AppNotification[],
    };
  }

  subscribe(onChange: () => void): () => void {
    const channel = this.db.channel('saferoute-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_locations' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_trip_status' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_stops' }, onChange)
      .subscribe();
    return () => { void this.db.removeChannel(channel); };
  }

  async scheduleTrip(input: { routeId: string; busId: string; driverId: string; scheduledAt: string }): Promise<void> {
    const { data: route, error: routeError } = await this.db.from('routes')
      .select('average_duration_min').eq('id', input.routeId).single();
    if (routeError) throw routeError;
    const { error } = await this.db.from('trips')
      .insert({
        route_id: input.routeId, bus_id: input.busId, driver_id: input.driverId,
        status: 'scheduled', scheduled_at: input.scheduledAt,
        estimated_duration_min: Number(route.average_duration_min),
      });
    if (error) throw error;
  }

  async startTrip(tripId: string): Promise<void> {
    const { error } = await this.db.rpc('start_assigned_trip', { p_trip: tripId });
    if (error) throw error;
  }

  async endTrip(tripId: string): Promise<void> {
    const { error } = await this.db.rpc('end_assigned_trip', { p_trip: tripId });
    if (error) throw error;
  }

  async pushLocation(tripId: string, point: Point, deviationM: number, etaMinutes: number): Promise<void> {
    const { error } = await this.db.rpc('record_trip_location', {
      p_trip: tripId,
      p_lat: point.lat,
      p_lng: point.lng,
      p_deviation_m: Math.max(0, Math.round(deviationM)),
      p_eta_minutes: Math.max(0, etaMinutes),
    });
    if (error) throw error;
  }

  async setStudentStatus(tripId: string, studentId: string, status: StudentStatus): Promise<void> {
    const { error } = await this.db.from('student_trip_status')
      .upsert({ trip_id: tripId, student_id: studentId, status, updated_at: new Date().toISOString() });
    if (error) throw error;
  }

  async reportIncident(input: { tripId: string | null; reportedBy: string; description: string }): Promise<Incident> {
    const ai = await classifyIncident(input.description);
    const { data, error } = await this.db.from('incidents').insert({
      trip_id: input.tripId, reported_by: input.reportedBy, description: input.description,
      category: ai.category, priority: ai.priority, summary: ai.summary, ai_source: ai.ai_source,
    }).select('*').single();
    if (error) throw error;
    return data as Incident;
  }

  async reviewIncident(id: string, priority: Priority, reviewed: boolean): Promise<void> {
    const { error } = await this.db.from('incidents').update({ priority, reviewed }).eq('id', id);
    if (error) throw error;
  }

  async sendNotification(input: { userId: string; title: string; message: string; kind: AppNotification['kind'] }): Promise<void> {
    const { error } = await this.db.from('notifications').insert({
      user_id: input.userId, title: input.title, message: input.message, kind: input.kind,
    });
    if (error) throw error;
  }

  async markNotificationRead(id: string): Promise<void> {
    throwIfError(await this.db.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));
  }

  async saveBus(bus: Omit<Bus, 'id'> & { id?: string }): Promise<void> {
    const { error } = bus.id
      ? await this.db.from('buses').update({ number: bus.number, capacity: bus.capacity }).eq('id', bus.id)
      : await this.db.from('buses').insert({ number: bus.number, capacity: bus.capacity });
    if (error) throw error;
  }
  async deleteBus(id: string): Promise<void> { throwIfError(await this.db.from('buses').delete().eq('id', id)); }

  async saveStudent(st: Omit<Student, 'id'> & { id?: string }): Promise<void> {
    const { error } = st.id
      ? await this.db.from('students').update({
          parent_id: st.parent_id, full_name: st.full_name, stop_id: st.stop_id, grade: st.grade,
        }).eq('id', st.id)
      : await this.db.from('students').insert({ parent_id: st.parent_id, stop_id: st.stop_id, full_name: st.full_name, grade: st.grade });
    if (error) throw error;
  }
  async deleteStudent(id: string): Promise<void> { throwIfError(await this.db.from('students').delete().eq('id', id)); }

  async saveDriver(d: { id: string; license_no: string; phone: string | null }): Promise<void> {
    throwIfError(await this.db.rpc('assign_driver_role', {
      driver_user_id: d.id,
      lic: d.license_no,
    }));
    throwIfError(await this.db.from('drivers').update({ phone: d.phone }).eq('id', d.id));
  }

  async saveRoute(r: { id?: string; name: string; deviation_threshold_m: number; average_duration_min: number }): Promise<void> {
    const { error } = r.id
      ? await this.db.from('routes').update(r).eq('id', r.id)
      : await this.db.from('routes').insert({ ...r, created_by: (await this.db.auth.getUser()).data.user?.id });
    if (error) throw error;
  }

  async saveStop(stop: Omit<RouteStop, 'id'> & { id?: string }): Promise<void> {
    const { error } = stop.id
      ? await this.db.from('route_stops').update({ seq: stop.seq, name: stop.name, lat: stop.lat, lng: stop.lng }).eq('id', stop.id)
      : await this.db.from('route_stops').insert({ route_id: stop.route_id, seq: stop.seq, name: stop.name, lat: stop.lat, lng: stop.lng });
    if (error) throw error;
  }
  async deleteStop(id: string): Promise<void> { throwIfError(await this.db.from('route_stops').delete().eq('id', id)); }
}

class UnconfiguredService implements DataService {
  private unavailable<T>(): Promise<T> {
    return Promise.reject(new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then restart the web app.'));
  }
  async getSession(): Promise<Session | null> { return null; }
  signIn(): Promise<Session> { return this.unavailable(); }
  signUp(): Promise<void> { return this.unavailable(); }
  async signOut(): Promise<void> {}
  load(): Promise<Snapshot> { return this.unavailable(); }
  subscribe(): () => void { return () => {}; }
  scheduleTrip(): Promise<void> { return this.unavailable(); }
  startTrip(): Promise<void> { return this.unavailable(); }
  endTrip(): Promise<void> { return this.unavailable(); }
  pushLocation(): Promise<void> { return this.unavailable(); }
  setStudentStatus(): Promise<void> { return this.unavailable(); }
  reportIncident(): Promise<Incident> { return this.unavailable(); }
  reviewIncident(): Promise<void> { return this.unavailable(); }
  sendNotification(): Promise<void> { return this.unavailable(); }
  markNotificationRead(): Promise<void> { return this.unavailable(); }
  saveBus(): Promise<void> { return this.unavailable(); }
  deleteBus(): Promise<void> { return this.unavailable(); }
  saveStudent(): Promise<void> { return this.unavailable(); }
  deleteStudent(): Promise<void> { return this.unavailable(); }
  saveDriver(): Promise<void> { return this.unavailable(); }
  saveRoute(): Promise<void> { return this.unavailable(); }
  saveStop(): Promise<void> { return this.unavailable(); }
  deleteStop(): Promise<void> { return this.unavailable(); }
}

export const api: DataService = config.isLive && supabase ? new SupabaseService() : new UnconfiguredService();
export { EMPTY };
