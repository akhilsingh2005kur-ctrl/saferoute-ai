-- ============================================================================
-- SafeRoute AI — PostgreSQL schema for Supabase
-- Run in Supabase SQL Editor (idempotent: safe to re-run)
-- ----------------------------------------------------------------------------
-- All student/sensitive data is protected by RLS. Roles are read from profiles
-- via SECURITY DEFINER helpers so clients can never spoof a role.
-- ============================================================================

create extension if not exists pgcrypto;

do $$ begin
  create type user_role as enum ('parent', 'driver', 'admin');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Core tables
-- ----------------------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'parent',
  full_name text not null check (char_length(full_name) between 2 and 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists parents (
  id uuid primary key references profiles(id) on delete cascade,
  phone text check (phone is null or char_length(phone) between 7 and 20),
  push_token text,
  created_at timestamptz not null default now()
);

create table if not exists drivers (
  id uuid primary key references profiles(id) on delete cascade,
  license_no text not null unique,
  phone text,
  push_token text,
  created_at timestamptz not null default now()
);

create table if not exists buses (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  capacity int not null check (capacity > 0 and capacity <= 120),
  created_at timestamptz not null default now()
);

create table if not exists routes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  deviation_threshold_m int not null default 200 check (deviation_threshold_m between 50 and 2000),
  average_duration_min numeric(6,2) not null default 24 check (average_duration_min > 0),
  active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references routes(id) on delete cascade,
  seq int not null check (seq > 0),
  name text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now(),
  unique (route_id, seq)
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references parents(id) on delete cascade,
  stop_id uuid references route_stops(id) on delete set null,
  full_name text not null check (char_length(full_name) between 2 and 120),
  grade text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Fictional roster entries stay separate from authenticated operational records.
create table if not exists sample_roster_parents (
  id text primary key check (id like 'SAMPLE-PARENT-%'),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text,
  is_sample boolean not null default true check (is_sample),
  created_at timestamptz not null default now()
);

create table if not exists sample_roster_drivers (
  id text primary key check (id like 'SAMPLE-DRIVER-%'),
  full_name text not null check (char_length(full_name) between 2 and 120),
  license_no text not null unique,
  phone text,
  is_sample boolean not null default true check (is_sample),
  created_at timestamptz not null default now()
);

create table if not exists sample_roster_students (
  id uuid primary key default gen_random_uuid(),
  parent_id text not null unique references sample_roster_parents(id) on delete cascade,
  stop_id uuid not null references route_stops(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 2 and 120),
  grade text not null,
  is_sample boolean not null default true check (is_sample),
  created_at timestamptz not null default now()
);

create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references routes(id),
  bus_id uuid not null references buses(id),
  driver_id uuid not null references drivers(id),
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'completed', 'cancelled')),
  scheduled_at timestamptz not null default now(),
  estimated_duration_min numeric(6,2),
  eta_minutes numeric(6,2),
  eta_updated_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  check (ended_at is null or started_at is null or ended_at >= started_at)
);
alter table trips add column if not exists scheduled_at timestamptz not null default now();

create table if not exists trip_locations (
  id bigint generated always as identity primary key,
  trip_id uuid not null references trips(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  deviation_m int not null default 0 check (deviation_m >= 0),
  recorded_at timestamptz not null default now(),
  unique (trip_id, recorded_at)
);

create table if not exists student_trip_status (
  trip_id uuid not null references trips(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  status text not null check (status in ('waiting', 'on_board', 'dropped', 'absent')),
  updated_at timestamptz not null default now(),
  primary key (trip_id, student_id)
);

create table if not exists incidents (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references trips(id) on delete set null,
  reported_by uuid not null references profiles(id) on delete cascade,
  description text not null check (char_length(description) between 5 and 1000),
  category text not null default 'Other',
  priority text not null default 'low' check (priority in ('low', 'medium', 'high')),
  summary text,
  ai_source text not null default 'rule-based' check (ai_source in ('rule-based', 'llm')),
  reviewed boolean not null default false,
  reviewed_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  message text not null,
  kind text not null default 'info' check (kind in ('info', 'pickup', 'dropoff', 'incident', 'sos', 'anomaly')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_trip_locations_trip_time on trip_locations (trip_id, recorded_at desc);
create index if not exists idx_trips_driver_status on trips (driver_id, status);
create index if not exists idx_trips_status_created on trips (status, created_at desc);
create unique index if not exists idx_one_active_trip_per_driver on trips (driver_id) where status = 'active';
create index if not exists idx_students_parent on students (parent_id);
create index if not exists idx_students_stop on students (stop_id);
create index if not exists route_stops_route_seq_idx on route_stops (route_id, seq);
create index if not exists idx_student_trip_status_student on student_trip_status (student_id);
create index if not exists idx_incidents_created on incidents (created_at desc);
create index if not exists idx_incidents_reviewed on incidents (reviewed, created_at desc);
create index if not exists idx_notifications_user_time on notifications (user_id, created_at desc);
create index if not exists idx_profiles_role on profiles (role);

-- ----------------------------------------------------------------------------
-- Timestamps + server-owned role management
-- ----------------------------------------------------------------------------
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_profiles_updated on profiles;
create trigger trg_profiles_updated before update on profiles for each row execute function touch_updated_at();
drop trigger if exists trg_routes_updated on routes;
create trigger trg_routes_updated before update on routes for each row execute function touch_updated_at();
drop trigger if exists trg_students_updated on students;
create trigger trg_students_updated before update on students for each row execute function touch_updated_at();

-- New signups always start as 'parent'. Admin/driver roles are elevated by a
-- database administrator or the setup script — never from client input.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), 'New user'))
  on conflict (id) do nothing;
  insert into parents (id, phone) values (new.id, new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- SECURITY DEFINER helpers prevent recursive RLS evaluation on profiles
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function is_driver() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'driver');
$$;

create or replace function drives(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips where id = t and driver_id = auth.uid());
$$;

create or replace function drives_student(p_trip uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.trips trip
    join public.students student on student.id = p_student
    join public.route_stops stop on stop.id = student.stop_id
    where trip.id = p_trip and trip.driver_id = auth.uid()
      and trip.status in ('scheduled', 'active') and stop.route_id = trip.route_id
  );
$$;

create or replace function rides(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.trips trip
    join public.route_stops stop on stop.route_id = trip.route_id
    join public.students student on student.stop_id = stop.id
    where trip.id = t and student.parent_id = auth.uid()
  );
$$;

create or replace function parent_of(student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students where id = student and parent_id = auth.uid());
$$;

-- Role changes are only allowed through a server-owned admin action.
create or replace function protect_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not is_admin() then
    raise exception 'Only admins can change account roles';
  end if;
  return new;
end $$;

drop trigger if exists trg_profiles_role_guard on profiles;
create trigger trg_profiles_role_guard before update on profiles
for each row execute function protect_profile_role();

-- Promote a driver after their driver record is created (admin only)
create or replace function assign_driver_role(driver_user_id uuid, lic text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only admins can assign driver roles'; end if;
  insert into drivers (id, license_no) values (driver_user_id, lic)
    on conflict (id) do update set license_no = excluded.license_no;
  update profiles set role = 'driver' where id = driver_user_id;
end $$;

create or replace function register_push_token(p_token text)
returns void language plpgsql security definer set search_path = public as $$
declare
  account_role user_role;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_token is not null and (
    char_length(p_token) > 512
    or p_token !~ '^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$'
  ) then
    raise exception 'Invalid Expo push token';
  end if;
  select role into account_role from profiles where id = auth.uid();
  if account_role = 'parent' then
    update parents set push_token = p_token where id = auth.uid();
  elsif account_role = 'driver' then
    update drivers set push_token = p_token where id = auth.uid();
  else
    raise exception 'Parent or driver account required';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array[
    'profiles','parents','drivers','students','buses','routes',
    'route_stops','trips','trip_locations','student_trip_status',
    'incidents','notifications','sample_roster_parents',
    'sample_roster_drivers','sample_roster_students'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists admin_all on %I', t);
    execute format('create policy admin_all on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Profiles: self read/update of name only; role changes are blocked
drop policy if exists own_profile on profiles;
create policy own_profile on profiles for select to authenticated using (id = auth.uid());
drop policy if exists parent_read_trip_driver_profile on profiles;
create policy parent_read_trip_driver_profile on profiles for select to authenticated
  using (exists (
    select 1 from public.trips trip
    where trip.driver_id = profiles.id and rides(trip.id)
  ));
drop policy if exists own_profile_update on profiles;
create policy own_profile_update on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists own_parent on parents;
create policy own_parent on parents for select to authenticated using (id = auth.uid());
drop policy if exists own_parent_update on parents;
create policy own_parent_update on parents for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists own_driver on drivers;
create policy own_driver on drivers for select to authenticated using (id = auth.uid() or is_admin());
drop policy if exists parent_read_trip_driver on drivers;
create policy parent_read_trip_driver on drivers for select to authenticated using (
  exists (select 1 from public.trips trip where trip.driver_id = drivers.id and rides(trip.id))
);

-- Students: parents see only their own children
drop policy if exists own_students on students;
create policy own_students on students for select to authenticated using (parent_id = auth.uid());
drop policy if exists driver_route_students on students;
create policy driver_route_students on students for select to authenticated
  using (exists (
    select 1
    from public.route_stops stop
    join public.trips trip on trip.route_id = stop.route_id
    where stop.id = students.stop_id and trip.driver_id = auth.uid()
      and trip.status in ('scheduled', 'active')
  ));

-- Routes & stops: readable by authenticated users for map display
drop policy if exists read_routes on routes;
create policy read_routes on routes for select to authenticated using (true);
drop policy if exists read_route_stops on route_stops;
create policy read_route_stops on route_stops for select to authenticated using (true);

-- Buses: drivers see their assigned bus, parents see bus of their child's trip
drop policy if exists read_buses on buses;
create policy read_buses on buses for select to authenticated using (
  exists (select 1 from public.trips t where t.bus_id = buses.id and (t.driver_id = auth.uid() or rides(t.id)))
);

-- Trips: driver sees own trips, parent sees trips involving their children
drop policy if exists read_trips on trips;
create policy read_trips on trips for select to authenticated using (driver_id = auth.uid() or rides(id));
drop policy if exists driver_start_trip on trips;
drop policy if exists driver_update_trips on trips;

create or replace function start_assigned_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not is_driver() then
    raise exception 'Only an authenticated driver can start a trip';
  end if;
  if exists (select 1 from trips where driver_id = auth.uid() and status = 'active') then
    raise exception 'End the current active trip before starting another';
  end if;
  update trips
  set status = 'active',
      started_at = now(),
      eta_minutes = estimated_duration_min,
      eta_updated_at = now()
  where id = p_trip and driver_id = auth.uid() and status = 'scheduled'
    and scheduled_at <= now();
  if not found then raise exception 'No eligible trip is assigned to this driver, or its departure time has not arrived'; end if;
end $$;

create or replace function end_assigned_trip(p_trip uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or (not is_admin() and not drives(p_trip)) then
    raise exception 'Only the assigned driver or an administrator can end this trip';
  end if;
  update trips set status = 'completed', ended_at = now(), eta_minutes = 0
  where id = p_trip and status = 'active';
  if not found then raise exception 'Trip is not active'; end if;
end $$;

create or replace function protect_trip_assignment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() and (
    new.driver_id is distinct from old.driver_id
    or new.bus_id is distinct from old.bus_id
    or new.route_id is distinct from old.route_id
  ) then
    raise exception 'Trip assignments can only be changed by an admin';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_trip_assignment on trips;
create trigger trg_protect_trip_assignment before update on trips
for each row execute function protect_trip_assignment();

-- Locations: efficient insert by assigned driver only
drop policy if exists read_locations on trip_locations;
create policy read_locations on trip_locations for select to authenticated using (drives(trip_id) or rides(trip_id));
drop policy if exists send_locations on trip_locations;

-- Student trip status: driver writes, only that child's parent reads
drop policy if exists drive_status on student_trip_status;
create policy drive_status on student_trip_status for all to authenticated
  using (drives_student(trip_id, student_id))
  with check (drives_student(trip_id, student_id));
drop policy if exists parent_read_status on student_trip_status;
create policy parent_read_status on student_trip_status for select to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.parent_id = auth.uid()));

-- Incidents: report requires membership in the trip; review is admin-only
drop policy if exists report_incidents on incidents;
create policy report_incidents on incidents for insert to authenticated
  with check (reported_by = auth.uid() and reviewed = false
    and (trip_id is null or drives(trip_id) or rides(trip_id)));
drop policy if exists read_incidents on incidents;
create policy read_incidents on incidents for select to authenticated
  using (reported_by = auth.uid() or (trip_id is not null and (drives(trip_id) or rides(trip_id))));

-- A trip immediately becomes visible to parents of students on its route.
create or replace function seed_trip_student_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into student_trip_status (trip_id, student_id, status)
  select new.id, student.id, 'waiting'
  from students student
  join route_stops stop on stop.id = student.stop_id
  where stop.route_id = new.route_id
  on conflict (trip_id, student_id) do nothing;
  return new;
end $$;

drop trigger if exists trg_seed_trip_students on trips;
create trigger trg_seed_trip_students after insert on trips
for each row execute function seed_trip_student_status();

create or replace function notify_student_trip_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  parent_user uuid;
  student_name text;
begin
  if new.status is not distinct from old.status or new.status not in ('on_board', 'dropped') then
    return new;
  end if;
  select parent_id, full_name into parent_user, student_name
  from students where id = new.student_id;
  insert into notifications (user_id, title, message, kind)
  values (
    parent_user,
    case new.status when 'on_board' then 'Pickup confirmed' else 'Drop-off confirmed' end,
    student_name || case new.status when 'on_board' then ' boarded the bus.' else ' was dropped off.' end,
    case new.status when 'on_board' then 'pickup' else 'dropoff' end
  );
  return new;
end $$;

drop trigger if exists trg_notify_student_trip_status on student_trip_status;
create trigger trg_notify_student_trip_status after insert or update on student_trip_status
for each row execute function notify_student_trip_status();

create or replace function notify_admin_incident() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, title, message, kind)
  select id, upper(new.priority) || ' · ' || new.category, coalesce(new.summary, new.description),
    case when new.priority = 'high' then 'sos' else 'incident' end
  from profiles where role = 'admin';
  return new;
end $$;

drop trigger if exists trg_notify_admin_incident on incidents;
create trigger trg_notify_admin_incident after insert on incidents
for each row execute function notify_admin_incident();

-- Notifications: private to the recipient
drop policy if exists own_notifications on notifications;
create policy own_notifications on notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists own_notification_read on notifications;
create policy own_notification_read on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Realtime publication (admin dashboard + parent/driver sync)
-- ----------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array[
    'trips', 'trip_locations', 'student_trip_status', 'incidents', 'notifications',
    'routes', 'route_stops', 'buses', 'students', 'drivers', 'profiles'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Server-side location dedupe: ignore < 10m movement within 5 seconds
drop function if exists record_trip_location(uuid, double precision, double precision);
create or replace function record_trip_location(
  p_trip uuid,
  p_lat double precision,
  p_lng double precision,
  p_deviation_m int,
  p_eta_minutes numeric
)
returns void language plpgsql security definer set search_path = public as $$
declare last_lat double precision; last_lng double precision; last_at timestamptz;
begin
  if not exists (
    select 1 from trips where id = p_trip and driver_id = auth.uid() and status = 'active'
  ) then raise exception 'Only the assigned driver can update an active trip'; end if;
  if p_lat is null or p_lng is null or p_deviation_m is null or p_eta_minutes is null
     or p_lat not between -90 and 90 or p_lng not between -180 and 180
     or p_deviation_m not between 0 and 100000
     or p_eta_minutes not between 0 and 1440 then
    raise exception 'Invalid location or ETA';
  end if;
  select lat, lng, recorded_at into last_lat, last_lng, last_at
    from trip_locations where trip_id = p_trip order by recorded_at desc limit 1;
  if last_at is not null and now() - last_at < interval '5 seconds'
     and sqrt(power((p_lat - last_lat) * 111000, 2) + power((p_lng - last_lng) * 108500, 2)) < 10 then
    return;
  end if;
  insert into trip_locations (trip_id, lat, lng, deviation_m)
  values (p_trip, p_lat, p_lng, p_deviation_m);
  update trips set eta_updated_at = now(), eta_minutes = p_eta_minutes
  where id = p_trip and status = 'active';
end $$;

create or replace function detect_route_deviation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  route_threshold int;
  trip_driver uuid;
begin
  select route.deviation_threshold_m, trip.driver_id
    into route_threshold, trip_driver
  from trips trip
  join routes route on route.id = trip.route_id
  where trip.id = new.trip_id;

  if route_threshold is null or new.deviation_m <= route_threshold then
    return new;
  end if;

  if exists (
    select 1 from incidents
    where trip_id = new.trip_id and description like 'Route deviation detected:%'
      and created_at > now() - interval '5 minutes'
  ) then
    return new;
  end if;

  insert into incidents (trip_id, reported_by, description, category, priority, summary, ai_source)
  values (
    new.trip_id,
    trip_driver,
    format('Route deviation detected: bus is %s m off route (threshold %s m).', new.deviation_m, route_threshold),
    'Route / delay',
    'medium',
    format('Bus is %s m off the planned route; the alert threshold is %s m.', new.deviation_m, route_threshold),
    'rule-based'
  );
  return new;
end $$;

drop trigger if exists trg_detect_route_deviation on trip_locations;
create trigger trg_detect_route_deviation after insert on trip_locations
for each row execute function detect_route_deviation();

revoke all on function record_trip_location(uuid, double precision, double precision, int, numeric) from public;
grant execute on function record_trip_location(uuid, double precision, double precision, int, numeric) to authenticated;
revoke all on function start_assigned_trip(uuid) from public;
grant execute on function start_assigned_trip(uuid) to authenticated;
revoke all on function end_assigned_trip(uuid) from public;
grant execute on function end_assigned_trip(uuid) to authenticated;
revoke all on function drives_student(uuid, uuid) from public;
grant execute on function drives_student(uuid, uuid) to authenticated;
revoke all on function assign_driver_role(uuid, text) from public;
grant execute on function assign_driver_role(uuid, text) to authenticated;
revoke all on function register_push_token(text) from public;
grant execute on function register_push_token(text) to authenticated;

-- PostgREST table privileges are required in addition to RLS policies.
grant usage on schema public to authenticated;
grant select, update on table public.profiles, public.drivers, public.parents to authenticated;
grant select, insert, update, delete on table
  public.buses, public.routes, public.route_stops, public.students
  to authenticated;
grant select on table
  public.sample_roster_parents, public.sample_roster_drivers, public.sample_roster_students
  to authenticated;
grant select, insert on table public.trips to authenticated;
grant select on table public.trip_locations to authenticated;
grant select, insert, update on table
  public.student_trip_status, public.incidents, public.notifications
  to authenticated;

-- The service_role key is server-only (Edge Functions, webhooks). It bypasses
-- RLS, so it also needs table/sequence privileges to read protected tables.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;
