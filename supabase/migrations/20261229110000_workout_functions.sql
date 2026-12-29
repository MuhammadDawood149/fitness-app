-- Phase 2: saving a workout, and the numbers from earlier workouts (Phase 2 SRS section 4).
-- Both run as the signed-in user (security invoker), so RLS decides which rows they reach.

-- Saves a whole workout with all its sets, or nothing (P2-D-30). Sending it again changes it:
-- sets that are no longer in the list are removed. The ids come from the phone.
-- p_sets: [{ "id", "exercise_id", "set_number", "weight_kg", "reps", "seconds", "completed_at" }]
create function public.save_session(p_session jsonb, p_sets jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_session ->> 'id')::uuid;
  v_plan_day_id uuid;
begin
  -- The day may have been removed from the plan before a workout done offline arrives.
  select d.id into v_plan_day_id
  from public.plan_days d where d.id = (p_session ->> 'plan_day_id')::uuid;

  insert into public.workout_sessions (
    id, user_id, plan_day_id, name, session_date, started_at, finished_at, note, feel
  )
  values (
    v_id, (select auth.uid()), v_plan_day_id, p_session ->> 'name',
    (p_session ->> 'session_date')::date, (p_session ->> 'started_at')::timestamptz,
    (p_session ->> 'finished_at')::timestamptz, p_session ->> 'note',
    (p_session ->> 'feel')::smallint
  )
  on conflict (id) do update set
    plan_day_id = excluded.plan_day_id,
    name = excluded.name,
    session_date = excluded.session_date,
    started_at = excluded.started_at,
    finished_at = excluded.finished_at,
    note = excluded.note,
    feel = excluded.feel;

  delete from public.session_sets where session_id = v_id;

  insert into public.session_sets (
    id, session_id, exercise_id, set_number, weight_kg, reps, seconds, completed_at
  )
  select
    x.id, v_id, x.exercise_id, x.set_number, x.weight_kg, x.reps, x.seconds, x.completed_at
  from jsonb_to_recordset(p_sets) as x (
    id uuid, exercise_id uuid, set_number smallint, weight_kg numeric, reps smallint,
    seconds smallint, completed_at timestamptz
  );
end;
$$;

-- For every exercise the user has done: the sets of the last two workouts with it (for the hint)
-- and, for each weight, the most reps and the most reps up to 12 (for the records). The formulas
-- themselves are only in packages/shared (P2-D-2).
-- p_before: only count workouts that started earlier than this; empty = all.
create function public.exercise_progress(p_before timestamptz)
returns table (
  exercise_id uuid, last_date date, last_sets jsonb, second_last_sets jsonb, best_sets jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  with done as (
    select
      t.exercise_id, t.set_number, t.completed_at, t.weight_kg, t.reps, t.seconds, s.session_date,
      dense_rank() over (partition by t.exercise_id order by s.started_at desc, s.id) as recency
    from public.workout_sessions s
    join public.session_sets t on t.session_id = s.id
    where s.user_id = (select auth.uid())
      and s.finished_at is not null
      and (p_before is null or s.started_at < p_before)
  ),
  best as (
    select d.exercise_id, d.weight_kg, max(d.reps) as reps
    from done d where d.reps > 0 group by d.exercise_id, d.weight_kg
    union
    select d.exercise_id, d.weight_kg, max(d.reps)
    from done d where d.reps between 1 and 12 group by d.exercise_id, d.weight_kg
  )
  select
    d.exercise_id,
    max(d.session_date) filter (where d.recency = 1),
    jsonb_agg(
      jsonb_build_object('weightKg', d.weight_kg, 'reps', d.reps, 'seconds', d.seconds)
      order by d.set_number, d.completed_at
    ) filter (where d.recency = 1),
    coalesce(jsonb_agg(
      jsonb_build_object('weightKg', d.weight_kg, 'reps', d.reps, 'seconds', d.seconds)
      order by d.set_number, d.completed_at
    ) filter (where d.recency = 2), '[]'),
    coalesce((
      select jsonb_agg(jsonb_build_object('weightKg', b.weight_kg, 'reps', b.reps, 'seconds', null))
      from best b where b.exercise_id = d.exercise_id
    ), '[]')
  from done d
  group by d.exercise_id;
$$;

revoke execute on function
  public.save_session(jsonb, jsonb), public.exercise_progress(timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function
  public.save_session(jsonb, jsonb), public.exercise_progress(timestamptz)
  to authenticated;
