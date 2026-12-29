create table if not exists public.nordeste_trip_budgets (
 day date not null references public.nordeste_trip_days(day) on delete cascade,
 auth_id uuid not null references public.nordeste_trip_members(auth_id) on delete cascade,
 cap numeric(10,2) not null check (cap >= 0 and cap <= 100000),
 primary key (day,auth_id)
);
alter table public.nordeste_trip_budgets enable row level security;
revoke all on public.nordeste_trip_budgets from public, anon, authenticated;
grant select,insert,update,delete on public.nordeste_trip_budgets to authenticated;
create policy nordeste_budgets_member_read on public.nordeste_trip_budgets for select to authenticated using (exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
create policy nordeste_budgets_own_insert on public.nordeste_trip_budgets for insert to authenticated with check (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
create policy nordeste_budgets_own_update on public.nordeste_trip_budgets for update to authenticated using (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid()))) with check (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));
create policy nordeste_budgets_own_delete on public.nordeste_trip_budgets for delete to authenticated using (auth_id=(select auth.uid()) and exists(select 1 from public.nordeste_trip_members m where m.auth_id=(select auth.uid())));