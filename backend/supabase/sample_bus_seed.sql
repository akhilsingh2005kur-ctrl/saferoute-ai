-- Add 28 clearly labeled sample buses to the two existing fleet records.
begin;

insert into public.buses (number, capacity)
select 'SAMPLE-BUS-' || lpad(n::text, 3, '0'), 40
from generate_series(3, 30) as gs(n)
on conflict (number) do update
set capacity = excluded.capacity;

do $$
begin
  if (select count(*) from public.buses) <> 30 then
    raise exception 'Expected exactly 30 buses after adding the sample fleet';
  end if;
end $$;

commit;
