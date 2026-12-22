export type Role = 'admin' | 'driver' | 'parent';
export type TripStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';
export type StudentStatus = 'waiting' | 'on_board' | 'dropped' | 'absent';
export type Priority = 'low' | 'medium' | 'high';
export type Point = { lat: number; lng: number };

export type Profile = { id: string; role: Role; full_name: string; created_at: string };
export type Bus = { id: string; number: string; capacity: number };
export type RouteStop = { id: string; route_id: string; seq: number; name: string; lat: number; lng: number };
export type Route = {
  id: string;
  name: string;
  deviation_threshold_m: number;
  average_duration_min: number;
  active: boolean;
  stops: RouteStop[];
};
export type Student = { id: string; parent_id: string; stop_id: string | null; full_name: string; grade: string | null };
export type Driver = { id: string; full_name: string; license_no: string; phone: string | null };
export type SampleParent = { id: string; full_name: string; phone: string | null; is_sample: true };
export type SampleDriver = { id: string; full_name: string; license_no: string; phone: string | null; is_sample: true };
export type SampleStudent = {
  id: string;
  parent_id: string;
  stop_id: string;
  full_name: string;
  grade: string;
  is_sample: true;
};
export type Trip = {
  id: string;
  route_id: string;
  bus_id: string;
  driver_id: string;
  status: TripStatus;
  scheduled_at: string;
  estimated_duration_min: number | null;
  eta_minutes: number | null;
  eta_updated_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};
export type TripLocation = { id: number | string; trip_id: string; lat: number; lng: number; deviation_m: number; recorded_at: string };
export type StudentTripStatus = { trip_id: string; student_id: string; status: StudentStatus; updated_at: string };
export type Incident = {
  id: string;
  trip_id: string | null;
  reported_by: string;
  description: string;
  category: string;
  priority: Priority;
  summary: string | null;
  ai_source: 'rule-based' | 'llm';
  reviewed: boolean;
  created_at: string;
};
export type AppNotification = {
  id: string;
  user_id: string;
  title: string;
  message: string;
  kind: 'info' | 'pickup' | 'dropoff' | 'incident' | 'sos' | 'anomaly';
  read_at: string | null;
  created_at: string;
};

export type Snapshot = {
  profiles: Profile[];
  buses: Bus[];
  routes: Route[];
  students: Student[];
  drivers: Driver[];
  sampleParents: SampleParent[];
  sampleDrivers: SampleDriver[];
  sampleStudents: SampleStudent[];
  trips: Trip[];
  locations: TripLocation[];
  studentStatuses: StudentTripStatus[];
  incidents: Incident[];
  notifications: AppNotification[];
};

export type Session = { userId: string; email: string; role: Role };
