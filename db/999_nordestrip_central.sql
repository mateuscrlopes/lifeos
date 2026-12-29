-- Staged Nordestrip central: run only after review, not a data import.
begin;
alter table public.nordeste_trip_days add column if not exists detail jsonb not null default '{}'::jsonb;
create table if not exists public.nordeste_trip_activity_checks (
 day date not null references public.nordeste_trip_days(day) on delete cascade,
 auth_id uuid not null references public.nordeste_trip_members(auth_id) on delete cascade,
 activity_key text not null check (length(activity_key) between 1 and 500),
 done boolean not null default false,
 primary key (day,auth_id,activity_key)
);
alter table public.nordeste_trip_activity_checks enable row level security;
revoke all on public.nordeste_trip_activity_checks from anon, public;
grant select, insert, update on public.nordeste_trip_activity_checks to authenticated;
create policy nordeste_checks_own_read on public.nordeste_trip_activity_checks for select to authenticated using (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
create policy nordeste_checks_own_insert on public.nordeste_trip_activity_checks for insert to authenticated with check (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
create policy nordeste_checks_own_update on public.nordeste_trip_activity_checks for update to authenticated using (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid()))) with check (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
commit;
