-- Phase 2, migration 2 of 3: who may touch the gym tables (NFR-2.6, D-30).

-- ---- 1. Grants -------------------------------------------------------------------------

revoke all on table
  public.exercises, public.workout_templates, public.template_days, public.template_exercises,
  public.plans, public.plan_days, public.plan_exercises,
  public.workout_sessions, public.session_sets
  from anon, authenticated, service_role;

grant select on table
  public.workout_templates, public.template_days, public.template_exercises
  to authenticated;
grant select, insert on table public.exercises to authenticated; -- never deleted (P2-D-18)
grant select, insert, update on table public.plans to authenticated; -- archived, not deleted
grant select, insert, update, delete on table
  public.plan_days, public.plan_exercises, public.workout_sessions, public.session_sets
  to authenticated;

-- ---- 2. Row level security -------------------------------------------------------------

alter table public.exercises enable row level security;
alter table public.workout_templates enable row level security;
alter table public.template_days enable row level security;
alter table public.template_exercises enable row level security;
alter table public.plans enable row level security;
alter table public.plan_days enable row level security;
alter table public.plan_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_sets enable row level security;

create policy "Users can read system exercises and their own exercises"
  on public.exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create policy "Users can add their own exercises"
  on public.exercises for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "Users can read all templates"
  on public.workout_templates for select to authenticated using (true);
create policy "Users can read all template days"
  on public.template_days for select to authenticated using (true);
create policy "Users can read all template exercises"
  on public.template_exercises for select to authenticated using (true);

-- "for all" covers select, insert, update and delete, as far as the grants above allow them.
create policy "Users can use their own plans"
  on public.plans for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- The sub-selects below go through the policies above, so they only find the user's own rows.
create policy "Users can use the days of their own plans"
  on public.plan_days for all to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id))
  with check (exists (select 1 from public.plans p where p.id = plan_id));

create policy "Users can use the exercises of their own plans"
  on public.plan_exercises for all to authenticated
  using (exists (select 1 from public.plan_days d where d.id = plan_day_id))
  with check (
    exists (select 1 from public.plan_days d where d.id = plan_day_id)
    and exists (select 1 from public.exercises e where e.id = exercise_id)
  );

create policy "Users can use their own workouts"
  on public.workout_sessions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (plan_day_id is null or exists (select 1 from public.plan_days d where d.id = plan_day_id))
  );

create policy "Users can use the sets of their own workouts"
  on public.session_sets for all to authenticated
  using (exists (select 1 from public.workout_sessions s where s.id = session_id))
  with check (
    exists (select 1 from public.workout_sessions s where s.id = session_id)
    and exists (select 1 from public.exercises e where e.id = exercise_id)
  );
