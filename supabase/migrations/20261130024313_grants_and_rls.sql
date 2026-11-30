-- Phase 0, migration 3 of 3: who may touch the 4 tables (NFR-0.3, D-30).
--
-- Two layers, both needed:
--   1. GRANTs say which roles may use a table at all, and for which commands.
--      New tables get no access automatically (D-30), so everything is granted here, explicitly.
--   2. RLS policies say which ROWS a signed-in user may see or change: only their own.
--
-- Roles: `anon` = no sign-in, `authenticated` = a signed-in user.
-- `anon` gets nothing. `authenticated` gets SELECT, INSERT and UPDATE, but no DELETE: rows are only
-- removed when the whole account is deleted, which cascades from auth.users (FR-0.24).

-- ---- 1. Grants -------------------------------------------------------------------------

-- Start from nothing, whatever the project's defaults are, then grant exactly what is needed.
revoke all on table
  public.profiles, public.weight_entries, public.daily_targets, public.gym_preferences
  from anon, authenticated, service_role;

grant select, insert, update on table
  public.profiles, public.weight_entries, public.daily_targets, public.gym_preferences
  to authenticated;

-- ---- 2. Row level security -------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.weight_entries enable row level security;
alter table public.daily_targets enable row level security;
alter table public.gym_preferences enable row level security;

-- `(select auth.uid())` is the signed-in user's id. Wrapping it in a sub-select lets Postgres
-- work it out once per query instead of once per row.

-- profiles
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- weight_entries
create policy "Users can read their own weights"
  on public.weight_entries for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own weights"
  on public.weight_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own weights"
  on public.weight_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- daily_targets
create policy "Users can read their own targets"
  on public.daily_targets for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own targets"
  on public.daily_targets for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own targets"
  on public.daily_targets for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- gym_preferences
create policy "Users can read their own gym preferences"
  on public.gym_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own gym preferences"
  on public.gym_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can change their own gym preferences"
  on public.gym_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
