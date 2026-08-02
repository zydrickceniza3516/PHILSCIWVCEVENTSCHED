-- ============================================================
-- EventSched - GRANT Permissions Fix
-- Run this in the Supabase SQL Editor (it runs as the postgres
-- superuser role, so GRANTs will take effect immediately).
-- Fixes: "permission denied for table X" (SQLSTATE 42501) for
-- service_role / anon / authenticated roles.
-- ============================================================

-- Grant table privileges to the three key roles
grant select, insert, update, delete on public.users            to service_role, anon, authenticated;
grant select, insert, update, delete on public.venues           to service_role, anon, authenticated;
grant select, insert, update, delete on public.events           to service_role, anon, authenticated;
grant select, insert, update, delete on public.event_venues     to service_role, anon, authenticated;
grant select, insert, update, delete on public.date_availability to service_role, anon, authenticated;

-- Grant sequence usage (needed for identity/serial columns on insert)
grant usage, select on all sequences in schema public to service_role, anon, authenticated;

-- Also cover any future tables/sequences in public
alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role, anon, authenticated;
alter default privileges in schema public
  grant usage, select on sequences to service_role, anon, authenticated;

-- Convenience check
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
order by table_name;

