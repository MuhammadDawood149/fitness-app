-- Phase 2, migration 3 of 3: creating and changing a plan, all or nothing (P2-D-15).
-- Both run as the signed-in user (security invoker), so RLS decides which rows they reach.

-- Copies a template into a new active plan and archives the old one (FR-2.7, FR-2.9).
-- p_weekdays: one weekday (1 = Monday) for each day of the template, in order (FR-2.10).
-- Returns the plan's id, or null if there is no such template.
create function public.create_plan(p_template_id uuid, p_weekdays smallint[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan_id uuid;
  v_day record;
  v_day_id uuid;
begin
  if not exists (select 1 from public.workout_templates t where t.id = p_template_id) then
    return null;
  end if;
  if cardinality(p_weekdays)
    <> (select count(*) from public.template_days d where d.template_id = p_template_id) then
    raise exception 'Each day needs one weekday' using errcode = 'check_violation';
  end if;

  update public.plans set is_active = false, archived_at = now()
  where user_id = (select auth.uid()) and is_active;

  insert into public.plans (user_id, source_template_id, name)
  select (select auth.uid()), t.id, t.name from public.workout_templates t where t.id = p_template_id
  returning id into v_plan_id;

  for v_day in
    select d.id, d.name, row_number() over (order by d.position) as place
    from public.template_days d
    where d.template_id = p_template_id
  loop
    insert into public.plan_days (plan_id, position, name, weekday)
    values (v_plan_id, v_day.place, v_day.name, p_weekdays[v_day.place])
    returning id into v_day_id;

    insert into public.plan_exercises (
      plan_day_id, position, exercise_id, sets, rep_min, rep_max, rest_seconds
    )
    select v_day_id, e.position, e.exercise_id, e.sets, e.rep_min, e.rep_max, e.rest_seconds
    from public.template_exercises e
    where e.template_day_id = v_day.id;
  end loop;

  return v_plan_id;
end;
$$;

-- Replaces the name, days and exercises of the active plan (FR-2.8, FR-2.10).
-- p_days, in order: [{ "id"?: ..., "name": ..., "weekday": ... or null, "exercises":
--   [{ "exercise_id": ..., "sets": ..., "rep_min": ..., "rep_max": ..., "rest_seconds": ... }] }].
-- A day sent with its id is changed and keeps its past workouts, one without an id is added, and
-- one left out is removed. Returns false if the user has no such active plan.
create function public.save_plan(p_id uuid, p_name text, p_days jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_day record;
  v_day_id uuid;
begin
  update public.plans set name = p_name where id = p_id and is_active;
  if not found then
    return false;
  end if;

  delete from public.plan_days d
  where d.plan_id = p_id
    and not exists (
      select 1 from jsonb_array_elements(p_days) x where (x ->> 'id')::uuid = d.id
    );

  for v_day in
    select x.value, x.ordinality as place from jsonb_array_elements(p_days) with ordinality x
  loop
    if v_day.value ->> 'id' is null then
      insert into public.plan_days (plan_id, position, name, weekday)
      values (
        p_id, v_day.place, v_day.value ->> 'name', (v_day.value ->> 'weekday')::smallint
      )
      returning id into v_day_id;
    else
      update public.plan_days d
      set
        position = v_day.place,
        name = v_day.value ->> 'name',
        weekday = (v_day.value ->> 'weekday')::smallint
      where d.id = (v_day.value ->> 'id')::uuid and d.plan_id = p_id
      returning d.id into v_day_id;
      if v_day_id is null then
        raise exception 'This day is not in the plan' using errcode = 'check_violation';
      end if;
      delete from public.plan_exercises e where e.plan_day_id = v_day_id;
    end if;

    insert into public.plan_exercises (
      plan_day_id, position, exercise_id, sets, rep_min, rep_max, rest_seconds
    )
    select
      v_day_id, x.ordinality, (x.value ->> 'exercise_id')::uuid, (x.value ->> 'sets')::smallint,
      (x.value ->> 'rep_min')::smallint, (x.value ->> 'rep_max')::smallint,
      (x.value ->> 'rest_seconds')::smallint
    from jsonb_array_elements(v_day.value -> 'exercises') with ordinality x;
  end loop;

  return true;
end;
$$;

revoke execute on function
  public.create_plan(uuid, smallint[]), public.save_plan(uuid, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function
  public.create_plan(uuid, smallint[]), public.save_plan(uuid, text, jsonb)
  to authenticated;
