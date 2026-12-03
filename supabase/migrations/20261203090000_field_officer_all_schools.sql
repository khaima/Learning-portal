-- A field officer can be given every school ("All schools", 3 December 2026),
-- by the Education Team or an administrator: one open 'all' row, with no
-- county or school. Ended, never deleted, like the others.

do $$
declare r record;
begin
  for r in select conname from pg_constraint
           where conrelid = 'public.staff_scopes'::regclass and contype = 'c'
  loop
    execute format('alter table public.staff_scopes drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.staff_scopes
  add constraint staff_scopes_type_check check (scope_type in ('county', 'school', 'all')),
  add constraint staff_scopes_place_check check (
       (scope_type = 'county' and county is not null and school_id is null)
    or (scope_type = 'school' and school_id is not null and county is null)
    or (scope_type = 'all' and county is null and school_id is null));

create unique index if not exists staff_scopes_open_all_uidx
  on public.staff_scopes (profile_id) where ended_at is null and scope_type = 'all';
