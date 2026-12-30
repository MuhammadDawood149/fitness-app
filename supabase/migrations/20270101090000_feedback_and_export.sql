-- Phase 6: messages to the team (FR-6.16), and all of a user's data in one answer (FR-6.13).

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  message text not null,
  app_version text not null,
  created_at timestamptz not null default now(),
  constraint feedback_message_length check (char_length(message) between 1 and 1000),
  constraint feedback_version_length check (char_length(app_version) between 1 and 20)
);

comment on table public.feedback is 'Messages from users. Only the user and admins can read them.';

create index feedback_user_id on public.feedback (user_id);

revoke all on table public.feedback from anon, authenticated, service_role;
grant select, insert on table public.feedback to authenticated;
alter table public.feedback enable row level security;

create policy "Users can read their own feedback, admins all"
  on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Users can send feedback"
  on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));

-- { "table name": [rows] }, only with rows of the signed-in user, admins too. One answer, because
-- the API returns at most 1,000 rows at a time.
create function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id)
  select jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.profiles x, me where x.user_id = me.id),
    'weight_entries', (select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date), '[]') from public.weight_entries x, me where x.user_id = me.id),
    'daily_targets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.valid_from), '[]') from public.daily_targets x, me where x.user_id = me.id),
    'gym_preferences', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.gym_preferences x, me where x.user_id = me.id),
    'foods', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.foods x, me where x.owner_id = me.id),
    'food_servings', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.food_servings x join public.foods f on f.id = x.food_id, me where f.owner_id = me.id),
    'log_entries', (select coalesce(jsonb_agg(to_jsonb(x) order by x.log_date), '[]') from public.log_entries x, me where x.user_id = me.id),
    'favourite_foods', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.favourite_foods x, me where x.user_id = me.id),
    'exercises', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.exercises x, me where x.owner_id = me.id),
    'plans', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.plans x, me where x.user_id = me.id),
    'plan_days', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.plan_days x join public.plans p on p.id = x.plan_id, me where p.user_id = me.id),
    'plan_exercises', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.plan_exercises x join public.plan_days d on d.id = x.plan_day_id join public.plans p on p.id = d.plan_id, me where p.user_id = me.id),
    'workout_sessions', (select coalesce(jsonb_agg(to_jsonb(x) order by x.started_at), '[]') from public.workout_sessions x, me where x.user_id = me.id),
    'session_sets', (select coalesce(jsonb_agg(to_jsonb(x) order by x.completed_at), '[]') from public.session_sets x join public.workout_sessions s on s.id = x.session_id, me where s.user_id = me.id),
    'measurements', (select coalesce(jsonb_agg(to_jsonb(x) order by x.measured_on), '[]') from public.measurements x, me where x.user_id = me.id),
    'check_ins', (select coalesce(jsonb_agg(to_jsonb(x) order by x.check_date), '[]') from public.check_ins x, me where x.user_id = me.id),
    'check_in_symptoms', (select coalesce(jsonb_agg(to_jsonb(x) order by x.check_date), '[]') from public.check_in_symptoms x, me where x.user_id = me.id),
    'check_in_pain', (select coalesce(jsonb_agg(to_jsonb(x) order by x.check_date), '[]') from public.check_in_pain x, me where x.user_id = me.id),
    'water_logs', (select coalesce(jsonb_agg(to_jsonb(x) order by x.log_date), '[]') from public.water_logs x, me where x.user_id = me.id),
    'patterns', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.patterns x, me where x.user_id = me.id),
    'proposals', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_on), '[]') from public.proposals x, me where x.user_id = me.id),
    'change_history', (select coalesce(jsonb_agg(to_jsonb(x) order by x.applied_on), '[]') from public.change_history x, me where x.user_id = me.id),
    'watched_foods', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.watched_foods x, me where x.user_id = me.id),
    'suggestion_settings', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.suggestion_settings x, me where x.user_id = me.id),
    'feedback', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]') from public.feedback x, me where x.user_id = me.id)
  );
$$;

revoke execute on function public.export_my_data() from public, anon, authenticated, service_role;
grant execute on function public.export_my_data() to authenticated;
