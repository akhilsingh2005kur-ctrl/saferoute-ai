-- ============================================================================
-- SafeRoute AI — Sample seed data (explicitly DEMO content)
-- Run AFTER schema.sql and AFTER creating auth users via Supabase Auth.
-- Replace the UUIDs below with the real auth.users IDs from your project.
-- ============================================================================

-- Example (run in Supabase Auth dashboard or via admin API):
--   admin@example.com / password123 (demo)
--   driver@example.com / password123 (demo)
--   parent@example.com / password123 (demo)
-- Then substitute their UUIDs into @admin_id, @driver_id, @parent_id below.

do $$
declare
  admin_id uuid;
  driver_id uuid;
  parent_id uuid;
  r uuid;
  b uuid;
  t uuid;
begin
  select id into admin_id from auth.users where email = 'admin@example.com';
  select id into driver_id from auth.users where email = 'driver@example.com';
  select id into parent_id from auth.users where email = 'parent@example.com';

  if admin_id is null or driver_id is null or parent_id is null then
    raise notice 'Seed skipped: create demo auth users first (admin@, driver@, parent@example.com)';
    return;
  end if;

  insert into profiles (id, role, full_name) values
    (admin_id, 'admin', 'A. Admin (demo)'),
    (driver_id, 'driver', 'R. Das (demo)'),
    (parent_id, 'parent', 'P. Sharma (demo)')
  on conflict (id) do update set role = excluded.role, full_name = excluded.full_name;

  insert into parents (id, phone) values (parent_id, '+91-9000000001') on conflict do nothing;
  insert into drivers (id, license_no, phone) values (driver_id, 'DEMO-LIC-01', '+91-9000000002') on conflict do nothing;

  insert into buses (number, capacity) values ('DEMO-07', 40)
    on conflict (number) do update set capacity = excluded.capacity returning id into b;

  insert into routes (name, deviation_threshold_m, average_duration_min, created_by)
    values ('Demo morning route', 200, 24, admin_id) returning id into r;

  insert into route_stops (route_id, seq, name, lat, lng) values
    (r, 1, 'Depot',        12.930, 77.600),
    (r, 2, 'Lake View',    12.936, 77.607),
    (r, 3, 'Park Gate',    12.945, 77.609),
    (r, 4, 'Market Road',  12.950, 77.618),
    (r, 5, 'Green School', 12.958, 77.624)
  on conflict (route_id, seq) do nothing;

  insert into students (parent_id, stop_id, full_name, grade)
  select parent_id, rs.id, v.name, v.grade
  from (values
    ('Asha (demo)', 'Grade 4'),
    ('Kabir (demo)', 'Grade 5'),
    ('Meera (demo)', 'Grade 3')
  ) v(name, grade)
  join route_stops rs on rs.route_id = r and rs.name in ('Lake View', 'Park Gate', 'Market Road')
  where v.name = case rs.name when 'Lake View' then 'Asha (demo)' when 'Park Gate' then 'Kabir (demo)' else 'Meera (demo)' end
  on conflict do nothing;

  insert into trips (route_id, bus_id, driver_id, status, estimated_duration_min)
  values (r, b, driver_id, 'scheduled', 24) returning id into t;

  insert into student_trip_status (trip_id, student_id, status)
  select t, s.id, 'waiting' from students s where s.parent_id = parent_id
  on conflict do nothing;

  insert into notifications (user_id, title, message, kind) values
    (parent_id, 'Welcome to SafeRoute AI', 'Track your child in real time once the driver starts the trip.', 'info'),
    (driver_id, 'Route assigned', 'Demo morning route · Bus DEMO-07', 'info');

  raise notice 'Seed complete (demo data). Route %, Trip %', r, t;
end $$;
