import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { mapsConfigured, mobileConfigured, supabase } from './src/lib/supabase';

type Role = 'admin' | 'driver' | 'parent';
type Point = { latitude: number; longitude: number };
type Profile = { id: string; role: Role; full_name: string };
type Student = { id: string; parent_id: string; stop_id: string | null; full_name: string; grade: string | null };
type RouteStop = { id: string; route_id: string; seq: number; name: string; lat: number; lng: number };
type RouteRecord = { id: string; name: string; average_duration_min: number; deviation_threshold_m: number; stops: RouteStop[] };
type Bus = { id: string; number: string; capacity: number };
type Trip = {
  id: string; route_id: string; bus_id: string; driver_id: string; status: string;
  scheduled_at: string;
  estimated_duration_min: number | null; eta_minutes: number | null;
  started_at: string | null; ended_at: string | null;
};
type StudentStatus = { trip_id: string; student_id: string; status: 'waiting' | 'on_board' | 'dropped' | 'absent'; updated_at: string };
type Notice = { id: string; title: string; message: string; kind: string; read_at: string | null; created_at: string };
type Incident = { id: string; category: string; priority: string; summary: string | null; description: string; created_at: string };
type Bundle = {
  profile: Profile | null;
  students: Student[];
  routes: RouteRecord[];
  buses: Bus[];
  trips: Trip[];
  activeTrip: Trip | null;
  activeBus: Bus | null;
  driverName: string | null;
  statuses: StudentStatus[];
  location: Point | null;
  notices: Notice[];
  incidents: Incident[];
};

const EMPTY: Bundle = {
  profile: null, students: [], routes: [], buses: [], trips: [], activeTrip: null,
  activeBus: null, driverName: null, statuses: [], location: null, notices: [], incidents: [],
};
const INK = '#10213f';
const MUTED = '#64748b';
const BLUE = '#2563eb';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function failIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function distance(a: Point, b: Point): number {
  const rad = (value: number) => value * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function routeDeviation(point: Point, stops: RouteStop[]): number {
  if (stops.length < 2) return 0;
  let minimum = Infinity;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const scale = 111_000;
    const ax = a.lat * scale;
    const ay = a.lng * scale * Math.cos(point.latitude * Math.PI / 180);
    const bx = b.lat * scale;
    const by = b.lng * scale * Math.cos(point.latitude * Math.PI / 180);
    const px = point.latitude * scale;
    const py = point.longitude * scale * Math.cos(point.latitude * Math.PI / 180);
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared)) : 0;
    minimum = Math.min(minimum, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return Math.round(minimum);
}

function estimateEta(point: Point, route: RouteRecord, startedAt?: string | null): number {
  const stops = route.stops;
  if (stops.length < 2) return Math.ceil(route.average_duration_min);
  let total = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    total += distance({ latitude: stops[i].lat, longitude: stops[i].lng }, { latitude: stops[i + 1].lat, longitude: stops[i + 1].lng });
  }
  let nearest = { distance: Infinity, index: 0 };
  for (let i = 0; i < stops.length - 1; i++) {
    const d = routeDeviation(point, [stops[i], stops[i + 1]]);
    if (d < nearest.distance) nearest = { distance: d, index: i };
  }
  let remaining = distance(point, { latitude: stops[nearest.index + 1].lat, longitude: stops[nearest.index + 1].lng });
  for (let i = nearest.index + 1; i < stops.length - 1; i++) {
    remaining += distance({ latitude: stops[i].lat, longitude: stops[i].lng }, { latitude: stops[i + 1].lat, longitude: stops[i + 1].lng });
  }
  const fraction = total > 0 ? Math.min(1, remaining / total) : 1;
  const elapsed = startedAt ? (Date.now() - new Date(startedAt).getTime()) / 60_000 : 0;
  return Math.max(0, Math.ceil(route.average_duration_min * fraction + Math.max(0, elapsed - route.average_duration_min * (1 - fraction)) * 0.35));
}

async function loadBundle(userId: string, selectedStudentId: string): Promise<Bundle> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const db = supabase;
  const { data: profileData, error: profileError } = await db.from('profiles')
    .select('id, role, full_name').eq('id', userId).single();
  failIfError(profileError);
  const profile = profileData as Profile;
  if (profile.role === 'admin') {
    return { ...EMPTY, profile };
  }

  const [studentResult, routeResult, busResult, tripResult, noticeResult, incidentResult] = await Promise.all([
    profile.role === 'parent'
      ? db.from('students').select('id, parent_id, stop_id, full_name, grade').eq('parent_id', userId)
      : Promise.resolve({ data: [], error: null }),
    db.from('routes').select('id, name, average_duration_min, deviation_threshold_m, active').eq('active', true),
    profile.role === 'driver'
      ? db.from('buses').select('id, number, capacity').order('number')
      : Promise.resolve({ data: [], error: null }),
    db.from('trips').select('id, route_id, bus_id, driver_id, status, scheduled_at, estimated_duration_min, eta_minutes, started_at, ended_at')
      .order('created_at', { ascending: false }).limit(30),
    db.from('notifications').select('id, title, message, kind, read_at, created_at')
      .order('created_at', { ascending: false }).limit(30),
    db.from('incidents').select('id, category, priority, summary, description, created_at')
      .order('created_at', { ascending: false }).limit(20),
  ]);
  [studentResult, routeResult, busResult, tripResult, noticeResult, incidentResult].forEach(result => failIfError(result.error));

  let students = (studentResult.data ?? []) as Student[];
  const routeRows = (routeResult.data ?? []) as Omit<RouteRecord, 'stops'>[];
  const { data: stopRows, error: stopError } = await db.from('route_stops')
    .select('id, route_id, seq, name, lat, lng').order('seq');
  failIfError(stopError);
  const stops = (stopRows ?? []) as RouteStop[];
  const routes = routeRows.map(route => ({
    ...route,
    stops: stops.filter(stop => stop.route_id === route.id),
  })) as RouteRecord[];
  const buses = (busResult.data ?? []) as Bus[];
  const trips = (tripResult.data ?? []) as Trip[];
  const activeTrips = trips.filter(trip => trip.status === 'active');
  let matchingRouteIds = new Set<string>();
  if (profile.role === 'parent') {
    const selectedStudent = students.find(student => student.id === selectedStudentId) ?? students[0];
    const stop = stops.find(item => item.id === selectedStudent?.stop_id);
    if (stop) matchingRouteIds.add(stop.route_id);
  }
  const activeTrip = profile.role === 'driver'
    ? activeTrips.find(trip => trip.driver_id === userId) ?? null
    : activeTrips.find(trip => matchingRouteIds.has(trip.route_id)) ?? null;
  const activeRoute = routes.find(route => route.id === activeTrip?.route_id);
  if (profile.role === 'driver' && activeRoute?.stops.length) {
    const { data: routeStudents, error: routeStudentError } = await db.from('students')
      .select('id, parent_id, stop_id, full_name, grade')
      .in('stop_id', activeRoute.stops.map(stop => stop.id));
    failIfError(routeStudentError);
    students = (routeStudents ?? []) as Student[];
  }
  const activeBus = activeTrip
    ? buses.find(bus => bus.id === activeTrip.bus_id) ?? null
    : null;
  if (activeTrip && !activeBus) {
    const { data: activeBusData, error: activeBusError } = await db.from('buses')
      .select('id, number, capacity').eq('id', activeTrip.bus_id).maybeSingle();
    failIfError(activeBusError);
    if (activeBusData) buses.push(activeBusData as Bus);
  }
  let driverName: string | null = null;
  let statuses: StudentStatus[] = [];
  let location: Point | null = null;
  if (activeTrip) {
    const [driverResult, statusResult, locationResult] = await Promise.all([
      profile.role === 'parent'
        ? db.from('profiles').select('full_name').eq('id', activeTrip.driver_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      db.from('student_trip_status').select('trip_id, student_id, status, updated_at').eq('trip_id', activeTrip.id),
      db.from('trip_locations').select('lat, lng').eq('trip_id', activeTrip.id)
        .order('recorded_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    failIfError(driverResult.error);
    failIfError(statusResult.error);
    failIfError(locationResult.error);
    driverName = driverResult.data?.full_name ?? null;
    statuses = (statusResult.data ?? []) as StudentStatus[];
    if (locationResult.data) location = { latitude: locationResult.data.lat, longitude: locationResult.data.lng };
  }
  return {
    profile, students, routes, buses, trips, activeTrip,
    activeBus: activeBus ?? buses.find(bus => bus.id === activeTrip?.bus_id) ?? null,
    driverName, statuses, location,
    notices: (noticeResult.data ?? []) as Notice[],
    incidents: (incidentResult.data ?? []) as Incident[],
  };
}

function AppContent() {
  const [session, setSession] = useState<Session | null>(null);
  const [bundle, setBundle] = useState<Bundle>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [signingUp, setSigningUp] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [incidentText, setIncidentText] = useState('');
  const [pushEnabled, setPushEnabled] = useState(false);
  const locationWriteAt = useRef(0);
  const writingLocation = useRef(false);

  const refresh = useCallback(async (userId: string, studentId = selectedStudentId) => {
    const next = await loadBundle(userId, studentId);
    setBundle(next);
  }, [selectedStudentId]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    void supabase.auth.getSession().then(({ data, error: authError }) => {
      failIfError(authError);
      if (mounted) setSession(data.session);
    }).catch(cause => {
      if (mounted) setError(cause instanceof Error ? cause.message : 'Unable to restore the sign-in session.');
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setBundle(EMPTY);
      setError('');
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setBundle(EMPTY);
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    void refresh(session.user.id).catch(cause => {
      if (mounted) setError(cause instanceof Error ? cause.message : 'Unable to load SafeRoute data.');
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [refresh, session]);

  useEffect(() => {
    if (!session || !supabase) return;
    const db = supabase;
    const channel = db.channel(`mobile-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, () => void refresh(session.user.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_locations' }, () => void refresh(session.user.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'student_trip_status' }, () => void refresh(session.user.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => void refresh(session.user.id))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => void refresh(session.user.id))
      .subscribe();
    return () => { void db.removeChannel(channel); };
  }, [refresh, session]);

  const activeRoute = useMemo(
    () => bundle.routes.find(route => route.id === bundle.activeTrip?.route_id) ?? null,
    [bundle.activeTrip, bundle.routes],
  );
  const scheduledTrips = bundle.profile?.role === 'driver'
    ? bundle.trips.filter(trip => trip.driver_id === session?.user.id && trip.status === 'scheduled')
    : [];
  const selectedStudent = bundle.students.find(student => student.id === selectedStudentId) ?? bundle.students[0] ?? null;
  const selectedStatus = bundle.activeTrip && selectedStudent
    ? bundle.statuses.find(row => row.trip_id === bundle.activeTrip?.id && row.student_id === selectedStudent.id)?.status
    : undefined;
  const mapPoint = bundle.location ?? (activeRoute?.stops[0]
    ? { latitude: activeRoute.stops[0].lat, longitude: activeRoute.stops[0].lng }
    : null);

  useEffect(() => {
    if (bundle.profile?.role !== 'driver' || !bundle.activeTrip || !activeRoute || !session || !supabase) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    void (async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Location permission is required to share the active bus trip.');
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 15, timeInterval: 5_000 },
        position => {
          const now = Date.now();
          if (writingLocation.current || now - locationWriteAt.current < 5_000) return;
          writingLocation.current = true;
          locationWriteAt.current = now;
          const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
          setBundle(current => ({ ...current, location: point }));
          const eta = estimateEta(point, activeRoute, bundle.activeTrip?.started_at);
          void Promise.resolve(supabase!.rpc('record_trip_location', {
            p_trip: bundle.activeTrip!.id,
            p_lat: point.latitude,
            p_lng: point.longitude,
            p_deviation_m: routeDeviation(point, activeRoute.stops),
            p_eta_minutes: eta,
          }).then(({ error: locationError }) => {
            if (locationError) setError(locationError.message);
          })).catch(cause => {
            setError(cause instanceof Error ? cause.message : 'Location update failed.');
          }).finally(() => { writingLocation.current = false; });
        },
      );
      if (cancelled) subscription.remove();
    })().catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to start location sharing.');
    });
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [activeRoute, bundle.activeTrip, bundle.profile?.role, session]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The request failed.');
    } finally {
      setBusy(false);
    }
  };

  const authenticate = async () => {
    if (!supabase) return setError('Mobile Supabase configuration is missing.');
    setError('');
    setMessage('');
    if (!email.includes('@') || password.length < 8 || (signingUp && fullName.trim().length < 2)) {
      return setError('Enter a valid email, an 8-character password, and your name when creating an account.');
    }
    setBusy(true);
    try {
      if (signingUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(), password, options: { data: { full_name: fullName.trim() } },
        });
        failIfError(signUpError);
        setMessage('Account created. Confirm your email if required, then sign in. New accounts are parent accounts.');
        setSigningUp(false);
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        failIfError(signInError);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const startTrip = async (tripId: string) => {
    if (!supabase || !session) throw new Error('Sign in to start an assigned trip.');
    const { error: startError } = await supabase.rpc('start_assigned_trip', { p_trip: tripId });
    failIfError(startError);
    await refresh(session.user.id);
  };

  const endTrip = async () => {
    if (!supabase || !session || !bundle.activeTrip) throw new Error('There is no active trip to end.');
    const { error: endError } = await supabase.rpc('end_assigned_trip', { p_trip: bundle.activeTrip.id });
    failIfError(endError);
    await refresh(session.user.id);
  };

  const updateStudentStatus = async (student: Student, status: StudentStatus['status']) => {
    if (!supabase || !bundle.activeTrip || bundle.profile?.role !== 'driver') throw new Error('Only the assigned driver can update trip attendance.');
    const { error: updateError } = await supabase.from('student_trip_status').upsert({
      trip_id: bundle.activeTrip.id, student_id: student.id, status, updated_at: new Date().toISOString(),
    });
    failIfError(updateError);
    if (session) await refresh(session.user.id);
  };

  const sendIncident = async (description: string) => {
    if (!supabase || !session) throw new Error('Sign in to report an incident.');
    const cleanDescription = description.trim();
    if (cleanDescription.length < 5 || cleanDescription.length > 1000) throw new Error('Incident descriptions must be 5–1000 characters.');
    let classification = {
      category: /sos|accident|crash|fire|injur|medical|emergency/i.test(cleanDescription) ? 'Emergency' : 'Other',
      priority: /sos|accident|crash|fire|injur|medical|emergency/i.test(cleanDescription) ? 'high' : 'low',
      summary: cleanDescription.slice(0, 120),
      ai_source: 'rule-based',
    };
    const { data: aiResult, error: aiError } = await supabase.functions.invoke('classify-incident', {
      body: { description: cleanDescription },
    });
    if (!aiError && aiResult?.category) classification = aiResult;
    const { error: insertError } = await supabase.from('incidents').insert({
      trip_id: bundle.activeTrip?.id ?? null, reported_by: session.user.id,
      description: cleanDescription, category: classification.category, priority: classification.priority,
      summary: classification.summary, ai_source: classification.ai_source,
    });
    failIfError(insertError);
    if (aiError) setMessage('Incident saved using rule-based classification because AI is unavailable.');
    setIncidentText('');
    await refresh(session.user.id);
  };

  const enableNotifications = async () => {
    if (!supabase || !session) throw new Error('Sign in to register notifications.');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('safety-alerts', {
        name: 'Safety alerts', importance: Notifications.AndroidImportance.MAX,
      });
    }
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status !== 'granted') permission = await Notifications.requestPermissionsAsync();
    if (permission.status !== 'granted') throw new Error('Notification permission was not granted.');
    const projectId = Constants.expoConfig?.extra?.eas?.projectId || undefined;
    const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    const { error: tokenError } = await supabase.rpc('register_push_token', { p_token: token });
    failIfError(tokenError);
    setPushEnabled(true);
    setMessage('This device is registered for safety alerts.');
  };

  const markRead = async (notice: Notice) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error: updateError } = await supabase.from('notifications')
      .update({ read_at: new Date().toISOString() }).eq('id', notice.id);
    failIfError(updateError);
    if (session) await refresh(session.user.id);
  };

  const signOut = async () => {
    if (!supabase) return;
    if (pushEnabled) {
      const { error: tokenError } = await supabase.rpc('register_push_token', { p_token: null });
      if (tokenError) setError(`Could not unregister this device's push token: ${tokenError.message}`);
    }
    const { error: signOutError } = await supabase.auth.signOut();
    failIfError(signOutError);
    setPushEnabled(false);
  };

  if (!mobileConfigured) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centerCard}>
          <Text style={styles.brand}>SafeRoute AI</Text>
          <Text style={styles.title}>Connect your Supabase project</Text>
          <Text style={styles.body}>Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env, then restart Expo. The app does not load sample accounts or simulated trips.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return <SafeAreaView style={styles.screen}><View style={styles.centerCard}><Text style={styles.body}>Loading secure session…</Text></View></SafeAreaView>;
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.authWrap}>
          <ScrollView contentContainerStyle={styles.authContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.brand}>SafeRoute AI</Text>
            <Text style={styles.title}>{signingUp ? 'Create parent account' : 'Sign in securely'}</Text>
            <Text style={styles.body}>School transportation updates for families and drivers.</Text>
            {signingUp && <TextInput style={styles.input} placeholder="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" />}
            <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput style={styles.input} placeholder="Password (minimum 8 characters)" value={password} onChangeText={setPassword} secureTextEntry />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {message ? <Text style={styles.success}>{message}</Text> : null}
            <ActionButton label={busy ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'} onPress={() => void authenticate()} disabled={busy} />
            <Pressable onPress={() => { setSigningUp(value => !value); setError(''); setMessage(''); }} style={styles.linkButton}>
              <Text style={styles.link}>{signingUp ? 'Already registered? Sign in' : 'New parent? Create an account'}</Text>
            </Pressable>
            <Text style={styles.caption}>Driver accounts are created by a school administrator. Account permissions come from the database, never from this device.</Text>
          </ScrollView>
        </KeyboardAvoidingView>
        <StatusBar style="dark" />
      </SafeAreaView>
    );
  }

  if (bundle.profile?.role === 'admin') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.centerCard}>
          <Text style={styles.brand}>SafeRoute AI</Text>
          <Text style={styles.title}>Use the web dashboard</Text>
          <Text style={styles.body}>Administrator tools are available in the secure web dashboard. This mobile app is for parent and driver accounts.</Text>
          <ActionButton label="Sign out" onPress={() => void run(signOut)} />
        </View>
      </SafeAreaView>
    );
  }

  const driver = bundle.profile?.role === 'driver';
  const busyTrip = busy && Boolean(bundle.activeTrip);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View>
              <Text style={styles.brand}>SafeRoute AI</Text>
              <Text style={styles.caption}>{driver ? 'Driver operations' : 'Family tracking'} · {bundle.profile?.full_name}</Text>
            </View>
            <Pressable onPress={() => void run(signOut)} accessibilityRole="button" style={styles.smallButton}><Text style={styles.smallButtonText}>Sign out</Text></Pressable>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {message ? <Text style={styles.success}>{message}</Text> : null}

          {driver && !bundle.activeTrip && (
            <Card title="Assigned trips" subtitle="Trips must be scheduled by your school administrator.">
              {scheduledTrips.length === 0
                ? <Text style={styles.body}>There are no scheduled trips assigned to your account.</Text>
                : scheduledTrips.map(trip => {
                  const route = bundle.routes.find(item => item.id === trip.route_id);
                  const bus = bundle.buses.find(item => item.id === trip.bus_id);
                  return (
                    <View key={trip.id} style={styles.studentRow}>
                      <View style={styles.studentInfo}>
                        <Text style={styles.studentName}>{route?.name ?? 'Assigned route'}</Text>
                        <Text style={styles.caption}>Bus {bus?.number ?? 'assigned'} · {new Date(trip.scheduled_at).toLocaleString()} · estimated {trip.estimated_duration_min ?? route?.average_duration_min ?? '—'} min</Text>
                      </View>
                      <ActionButton label={busy ? 'Starting…' : 'Start'} onPress={() => void run(() => startTrip(trip.id))} disabled={busy} />
                    </View>
                  );
                })}
            </Card>
          )}

          {bundle.activeTrip && activeRoute && (
            <>
              <Card title={driver ? 'Active trip' : selectedStudent ? selectedStudent.full_name : 'Child bus status'}
                subtitle={`${activeRoute.name}${bundle.activeBus ? ` · Bus ${bundle.activeBus.number}` : ''}`}>
                {!driver && bundle.students.length > 1 && (
                  <View style={styles.choices}>
                    {bundle.students.map(student => (
                      <Choice key={student.id} label={student.full_name} selected={student.id === selectedStudent?.id}
                        onPress={() => { setSelectedStudentId(student.id); if (session) void refresh(session.user.id, student.id).catch(cause => setError(String(cause))); }} />
                    ))}
                  </View>
                )}
                <View style={styles.statusRow}>
                  <Text style={styles.statusLabel}>Trip status</Text>
                  <Text style={styles.statusValue}>{selectedStatus?.replace('_', ' ') ?? 'waiting'}</Text>
                </View>
                {!driver && <Text style={styles.body}>Arrival estimate: {bundle.activeTrip.eta_minutes == null ? 'Updating…' : `about ${Math.ceil(bundle.activeTrip.eta_minutes)} min`} · estimated, not guaranteed</Text>}
                {!driver && <Text style={styles.body}>Driver: {bundle.driverName ?? 'Assigned driver'}</Text>}
                {driver && <ActionButton label={busyTrip ? 'Ending…' : 'End trip'} danger onPress={() => void run(endTrip)} disabled={busy} />}
              </Card>
              <Card title="Live route" subtitle="Location updates are shared only while the trip is active.">
                {mapsConfigured && activeRoute.stops.length && mapPoint ? (
                  <MapView style={styles.map} region={{
                    ...mapPoint, latitudeDelta: 0.035, longitudeDelta: 0.035,
                  }} showsUserLocation={driver}>
                    <Polyline coordinates={activeRoute.stops.map(stop => ({ latitude: stop.lat, longitude: stop.lng }))} strokeColor={BLUE} strokeWidth={4} />
                    {activeRoute.stops.map(stop => <Marker key={stop.id} coordinate={{ latitude: stop.lat, longitude: stop.lng }} title={`${stop.seq}. ${stop.name}`} />)}
                    {bundle.location && <Marker coordinate={bundle.location} title="Current bus location" pinColor="#0ea5e9" />}
                  </MapView>
                ) : <Text style={styles.body}>{mapsConfigured
                  ? 'A route map is unavailable until route stops and location are configured.'
                  : 'Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY and rebuild the app to enable the native map.'}</Text>}
              </Card>
            </>
          )}

          {driver && bundle.activeTrip && (
            <Card title="Student attendance" subtitle="Pickup and drop-off changes notify each student's parent.">
              {bundle.students.length === 0 ? <Text style={styles.body}>No students are assigned to this route.</Text> :
                bundle.students.map(student => {
                  const status = bundle.statuses.find(row => row.student_id === student.id)?.status ?? 'waiting';
                  return (
                    <View key={student.id} style={styles.studentRow}>
                      <View style={styles.studentInfo}>
                        <Text style={styles.studentName}>{student.full_name}</Text>
                        <Text style={styles.caption}>{student.grade ?? 'Student'} · {status.replace('_', ' ')}</Text>
                      </View>
                      <ActionButton label={status === 'waiting' ? 'Picked up' : status === 'on_board' ? 'Dropped off' : 'Complete'}
                        onPress={() => void run(() => updateStudentStatus(student, status === 'waiting' ? 'on_board' : 'dropped'))}
                        disabled={busy || status === 'dropped' || status === 'absent'} />
                    </View>
                  );
                })}
            </Card>
          )}

          {!driver && !bundle.activeTrip && (
            <Card title={bundle.students.length ? 'No active school trip' : 'No linked students'}
              subtitle={bundle.students.length ? 'Live tracking begins when the assigned driver starts a trip.' : 'Contact your school administrator to link your child to this account.'}>
              {bundle.students.map(student => (
                <View key={student.id} style={styles.studentRow}>
                  <Text style={styles.studentName}>{student.full_name}</Text>
                  <Text style={styles.caption}>{student.grade ?? 'Student'}</Text>
                </View>
              ))}
            </Card>
          )}

          <Card title="Safety alerts">
            <View style={styles.actionRow}>
              <ActionButton label={pushEnabled ? 'Alerts enabled' : 'Enable push alerts'}
                onPress={() => void run(enableNotifications)} disabled={busy || pushEnabled} />
              <ActionButton label="Emergency SOS" danger
                onPress={() => Alert.alert('Emergency SOS', 'Notify the school operations team now?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Send SOS', style: 'destructive', onPress: () => void run(() => sendIncident(`SOS: emergency assistance requested by ${driver ? 'driver' : 'parent'}`)) },
                ])} disabled={busy} />
            </View>
            <TextInput value={incidentText} onChangeText={setIncidentText} placeholder="Describe a safety incident" placeholderTextColor="#94a3b8"
              style={[styles.input, styles.multiline]} multiline maxLength={1000} />
            <ActionButton label="Report incident" onPress={() => void run(() => sendIncident(incidentText))}
              disabled={busy || incidentText.trim().length < 5} />
            {bundle.notices.map(notice => (
              <Pressable key={notice.id} onPress={() => !notice.read_at && void run(() => markRead(notice))} style={styles.notice}>
                <Text style={styles.noticeTitle}>{notice.title}</Text>
                <Text style={styles.caption}>{notice.message}</Text>
                {!notice.read_at && <Text style={styles.link}>Mark as read</Text>}
              </Pressable>
            ))}
          </Card>

          <Card title="Recent trips">
            {bundle.trips.length === 0 ? <Text style={styles.body}>Trip history will appear here.</Text> :
              bundle.trips.slice(0, 8).map(trip => (
                <View key={trip.id} style={styles.studentRow}>
                  <Text style={styles.studentName}>{bundle.routes.find(route => route.id === trip.route_id)?.name ?? 'Route'}</Text>
                  <Text style={styles.caption}>{trip.status} · {trip.started_at ? new Date(trip.started_at).toLocaleString() : new Date(trip.scheduled_at).toLocaleString()}</Text>
                </View>
              ))}
          </Card>

          {bundle.incidents.length > 0 && <Card title="Safety event timeline">
            {bundle.incidents.slice(0, 8).map(incident => (
              <View key={incident.id} style={styles.notice}>
                <Text style={styles.noticeTitle}>{incident.priority.toUpperCase()} · {incident.category}</Text>
                <Text style={styles.caption}>{incident.summary ?? incident.description}</Text>
                <Text style={styles.caption}>{new Date(incident.created_at).toLocaleString()}</Text>
              </View>
            ))}
          </Card>}
        </ScrollView>
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function ActionButton({ label, onPress, disabled, danger }: {
  label: string; onPress: () => void; disabled?: boolean; danger?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={[styles.button, danger && styles.dangerButton, disabled && styles.disabledButton]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.choice, selected && styles.choiceSelected]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {subtitle ? <Text style={styles.caption}>{subtitle}</Text> : null}
      <View style={styles.cardContent}>{children}</View>
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f3f6fb' },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  authWrap: { flex: 1, justifyContent: 'center' },
  authContent: { padding: 24, gap: 14, justifyContent: 'center', flexGrow: 1 },
  centerCard: { flex: 1, justifyContent: 'center', padding: 28, gap: 14 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: BLUE, fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  title: { color: INK, fontSize: 25, lineHeight: 31, fontWeight: '800' },
  body: { color: MUTED, fontSize: 14, lineHeight: 21, marginTop: 7 },
  caption: { color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 17, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { color: INK, fontSize: 17, fontWeight: '700' },
  cardContent: { gap: 10, marginTop: 13 },
  input: { minHeight: 48, borderRadius: 12, borderColor: '#dbe3ef', borderWidth: 1, backgroundColor: '#fff', paddingHorizontal: 14, color: INK, fontSize: 14 },
  multiline: { minHeight: 82, textAlignVertical: 'top', paddingTop: 12 },
  button: { minHeight: 44, borderRadius: 12, paddingHorizontal: 15, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  dangerButton: { backgroundColor: '#b42335' },
  disabledButton: { opacity: 0.48 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  smallButton: { borderRadius: 10, borderColor: '#dbe3ef', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  smallButtonText: { color: INK, fontSize: 12, fontWeight: '700' },
  linkButton: { alignItems: 'center', paddingVertical: 5 },
  link: { color: BLUE, fontSize: 12, fontWeight: '700', marginTop: 5 },
  error: { color: '#b42335', backgroundColor: '#fff0f1', borderRadius: 10, padding: 10, fontSize: 12, lineHeight: 18 },
  success: { color: '#067647', backgroundColor: '#ecfdf3', borderRadius: 10, padding: 10, fontSize: 12, lineHeight: 18 },
  label: { color: INK, fontSize: 12, fontWeight: '700', marginTop: 4 },
  choice: { borderRadius: 10, borderWidth: 1, borderColor: '#dbe3ef', padding: 10 },
  choiceSelected: { borderColor: BLUE, backgroundColor: '#eff6ff' },
  choiceText: { color: INK, fontSize: 12, fontWeight: '600' },
  choiceTextSelected: { color: BLUE },
  choices: { gap: 8, marginTop: 8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#eef2f7' },
  statusLabel: { color: MUTED, fontSize: 12 },
  statusValue: { color: INK, fontSize: 13, fontWeight: '700', textTransform: 'capitalize' },
  map: { height: 250, borderRadius: 14, overflow: 'hidden' },
  actionRow: { gap: 9 },
  studentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderColor: '#eef2f7' },
  studentInfo: { flex: 1 },
  studentName: { color: INK, fontSize: 13, fontWeight: '700' },
  notice: { borderTopWidth: 1, borderColor: '#eef2f7', paddingTop: 10, marginTop: 4 },
  noticeTitle: { color: INK, fontSize: 12, fontWeight: '700' },
});
