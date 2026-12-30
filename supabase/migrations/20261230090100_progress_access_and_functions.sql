-- Phase 3, migration 2 of 2: who may touch the new tables (NFR-3.6, D-30), and three functions.
-- The functions run as the signed-in user (security invoker), so RLS decides what they reach.

revoke all on table
  public.measurements, public.check_ins, public.check_in_symptoms, public.check_in_pain,
  public.water_logs
  from anon, authenticated, service_role;
grant select, insert, update, delete on table
  public.measurements, public.check_ins, public.check_in_symptoms, public.check_in_pain,
  public.water_logs
  to authenticated;

alter table public.measurements enable row level security;
alter table public.check_ins enable row level security;
alter table public.check_in_symptoms enable row level security;
alter table public.check_in_pain enable row level security;
alter table public.water_logs enable row level security;

create policy "Users can use their own measurements"
  on public.measurements for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can use their own check-ins"
  on public.check_ins for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can use the symptoms of their own check-ins"
  on public.check_in_symptoms for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can use the pain of their own check-ins"
  on public.check_in_pain for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    -- This sub-select goes through the policies of workout_sessions: only the user's own.
    and (session_id is null
      or exists (select 1 from public.workout_sessions s where s.id = session_id))
  );
create policy "Users can use their own water logs"
  on public.water_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Saves a whole check-in, or nothing. Sending it again replaces that day's (FR-3.12, T3-8).
-- p_symptoms: [{ "symptom", "severity" }]
-- p_pains: [{ "body_part", "side", "level", "during_workout", "session_id" }]
create function public.save_check_in(
  p_date date, p_check_in jsonb, p_symptoms jsonb, p_pains jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  insert into public.check_ins (
    user_id, check_date, energy, sleep_hours, sleep_quality, mood, note
  )
  values (
    v_user, p_date, (p_check_in ->> 'energy')::smallint, (p_check_in ->> 'sleep_hours')::numeric,
    (p_check_in ->> 'sleep_quality')::smallint, (p_check_in ->> 'mood')::smallint,
    p_check_in ->> 'note'
  )
  on conflict (user_id, check_date) do update set
    energy = excluded.energy,
    sleep_hours = excluded.sleep_hours,
    sleep_quality = excluded.sleep_quality,
    mood = excluded.mood,
    note = excluded.note;

  delete from public.check_in_symptoms where user_id = v_user and check_date = p_date;
  insert into public.check_in_symptoms (user_id, check_date, symptom, severity)
  select v_user, p_date, x.symptom, x.severity
  from jsonb_to_recordset(p_symptoms) as x (symptom public.symptom, severity public.severity);

  delete from public.check_in_pain where user_id = v_user and check_date = p_date;
  insert into public.check_in_pain (
    user_id, check_date, body_part, side, level, during_workout, session_id
  )
  select
    v_user, p_date, x.body_part, x.side, x.level, x.during_workout,
    -- The workout may not have arrived yet, or may be deleted: then only the link is missing.
    (select s.id from public.workout_sessions s where s.id = x.session_id)
  from jsonb_to_recordset(p_pains) as x (
    body_part public.body_part, side public.body_side, level smallint, during_workout boolean,
    session_id uuid
  );
end;
$$;

-- On which days the user did something, for the streaks and the list of past weeks. One answer
-- instead of one row per entry, because the API returns at most 1,000 rows at a time.
create function public.active_days()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'food', (
      select coalesce(jsonb_agg(distinct e.log_date), '[]') from public.log_entries e
      where e.user_id = (select auth.uid()) and e.deleted_at is null
    ),
    'check_in', (
      select coalesce(jsonb_agg(c.check_date), '[]') from public.check_ins c
      where c.user_id = (select auth.uid())
    ),
    'workout', (
      select coalesce(jsonb_agg(distinct s.session_date), '[]') from public.workout_sessions s
      where s.user_id = (select auth.uid()) and s.finished_at is not null
    )
  );
$$;

-- Every weight, oldest first: the trend needs them all, also after more than 1,000 days (P3-D-8).
create function public.all_weights()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object('date', w.entry_date, 'weightKg', w.weight_kg) order by w.entry_date
    ), '[]'
  )
  from public.weight_entries w where w.user_id = (select auth.uid());
$$;

revoke execute on function
  public.save_check_in(date, jsonb, jsonb, jsonb), public.active_days(), public.all_weights()
  from public, anon, authenticated, service_role;
grant execute on function
  public.save_check_in(date, jsonb, jsonb, jsonb), public.active_days(), public.all_weights()
  to authenticated;
