-- Synthetic display-only roster data. Names are fictional; no phone numbers are generated.
begin;

do $$
begin
  if (
    select count(*)
    from public.route_stops
    where name in (
      'Central School Gate',
      'Community Park Pickup',
      'Main Road Crossing',
      'Market Junction',
      'Riverside Colony Stop',
      'Riverside School Gate'
    )
  ) <> 6 then
    raise exception 'Expected all six existing sample route stops before seeding the roster';
  end if;
end $$;

with first_names as (
  select * from unnest(array[
    'Aditi','Tanvi','Diya','Tara','Saanvi','Pooja','Radhika','Simran','Nandini','Sakshi'
  ]) with ordinality as f(name, ord)
), surnames as (
  select * from unnest(array[
    'Mehra','Bhatia','Chawla','Desai','Joshi','Malhotra','Menon','Saxena','Shah','Sethi'
  ]) with ordinality as s(name, ord)
), names as (
  select row_number() over (order by f.ord, s.ord) as n,
         f.name || ' ' || s.name as full_name
  from first_names f cross join surnames s
)
insert into public.sample_roster_parents (id, full_name)
select 'SAMPLE-PARENT-' || lpad(n::text, 3, '0'), full_name
from names
on conflict (id) do update set full_name = excluded.full_name;

with first_names as (
  select * from unnest(array[
    'Vikram','Rohit','Manish','Prakash','Amit','Sanjay'
  ]) with ordinality as f(name, ord)
), surnames as (
  select * from unnest(array[
    'Kumar','Singh','Patel','Sharma','Verma'
  ]) with ordinality as s(name, ord)
), names as (
  select row_number() over (order by f.ord, s.ord) as n,
         f.name || ' ' || s.name as full_name
  from first_names f cross join surnames s
)
insert into public.sample_roster_drivers (id, full_name, license_no)
select 'SAMPLE-DRIVER-' || lpad(n::text, 3, '0'),
       full_name,
       'SAMPLE-LICENSE-' || lpad(n::text, 3, '0')
from names
on conflict (id) do update
set full_name = excluded.full_name, license_no = excluded.license_no;

with first_names as (
  select * from unnest(array[
    'Yash','Kabir','Advait','Dhruv','Atharv','Om','Rudra','Shaurya','Samar','Ansh'
  ]) with ordinality as f(name, ord)
), surnames as (
  select * from unnest(array[
    'Khanna','Agarwal','Chopra','Garg','Kohli','Kulkarni','Mukherjee','Pandey','Reddy','Thakur'
  ]) with ordinality as s(name, ord)
), names as (
  select row_number() over (order by f.ord, s.ord) as n,
         f.name || ' ' || s.name as full_name
  from first_names f cross join surnames s
)
insert into public.sample_roster_students (parent_id, stop_id, full_name, grade)
select 'SAMPLE-PARENT-' || lpad(names.n::text, 3, '0'),
       stop.id,
       names.full_name,
       ((names.n - 1) % 12 + 1)::text
from names
join public.sample_roster_parents parent
  on parent.id = 'SAMPLE-PARENT-' || lpad(names.n::text, 3, '0')
cross join lateral (
  select route_stop.id
  from public.route_stops route_stop
  join (values
    ('Central School Gate', 1),
    ('Community Park Pickup', 2),
    ('Main Road Crossing', 3),
    ('Market Junction', 4),
    ('Riverside Colony Stop', 5),
    ('Riverside School Gate', 6)
  ) as stop_names(name, sort_order) on stop_names.name = route_stop.name
  order by stop_names.sort_order
  offset ((names.n - 1) % 6)
  limit 1
) stop
on conflict (parent_id) do update
set stop_id = excluded.stop_id, full_name = excluded.full_name, grade = excluded.grade;

do $$
begin
  if (select count(*) from public.sample_roster_drivers) <> 30 then
    raise exception 'Sample driver roster must contain exactly 30 records';
  end if;
  if (select count(*) from public.sample_roster_parents) <> 100 then
    raise exception 'Sample parent roster must contain exactly 100 records';
  end if;
  if (select count(*) from public.sample_roster_students) <> 100 then
    raise exception 'Sample student roster must contain exactly 100 records';
  end if;
  if exists (select 1 from public.sample_roster_students where stop_id is null) then
    raise exception 'Every sample student must have an assigned route stop';
  end if;
end $$;

commit;
