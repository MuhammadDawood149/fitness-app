-- Phase 5, migration 2 of 2: who may touch the new tables (NFR-5.10), and the functions.
-- All functions run as the signed-in user (security invoker), so RLS decides what they reach.

revoke all on table
  public.patterns, public.proposals, public.change_history, public.watched_foods,
  public.suggestion_settings
  from anon, authenticated, service_role;
grant select, insert, update, delete on table public.patterns, public.watched_foods to authenticated;
-- What was proposed and changed is never deleted, except with the account.
grant select, insert, update on table
  public.proposals, public.change_history, public.suggestion_settings
  to authenticated;

alter table public.patterns enable row level security;
alter table public.proposals enable row level security;
alter table public.change_history enable row level security;
alter table public.watched_foods enable row level security;
alter table public.suggestion_settings enable row level security;

create policy "Users can use their own patterns"
  on public.patterns for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can use their own proposals"
  on public.proposals for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users can use their own change history"
  on public.change_history for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    -- This sub-select goes through the policies of proposals: only the user's own.
    and exists (select 1 from public.proposals p where p.id = proposal_id)
  );
create policy "Users can use their own watched foods"
  on public.watched_foods for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    -- Only foods the user can see.
    and exists (select 1 from public.foods f where f.id = food_id)
  );
create policy "Users can use their own suggestion settings"
  on public.suggestion_settings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Which foods were eaten on which days, each once per day. One answer, because the API returns at
-- most 1,000 rows at a time. A food that was deleted since has no id.
create function public.foods_eaten(p_from date, p_to date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('date', x.log_date, 'foodId', x.food_id, 'foodName', x.name)), '[]'
  )
  from (
    select e.log_date, e.food_id, min(coalesce(f.name, e.food_name)) as name
    from public.log_entries e
    left join public.foods f on f.id = e.food_id
    where e.user_id = (select auth.uid()) and e.deleted_at is null
      and e.log_date between p_from and p_to
    group by e.log_date, e.food_id
  ) x;
$$;

-- Saves what the daily run found, at most once a day (FR-5.1). Returns false if it already ran.
-- p_patterns: [{ "food_id"?, "symptom"?, "exercise_id"?, "body_part"?, "finding" }]
-- p_change: the one new proposal, or null. p_expires_on: its last day.
create function public.save_suggestion_run(
  p_today date, p_patterns jsonb, p_change jsonb, p_expires_on date
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  insert into public.suggestion_settings (user_id) values (v_user) on conflict do nothing;
  -- Two phones at the same moment: the second one waits here and then finds the day taken.
  update public.suggestion_settings set last_run_on = p_today
  where user_id = v_user and enabled and last_run_on is distinct from p_today;
  if not found then
    return false;
  end if;

  -- What isn't found any more goes, unless "not related" still has to be remembered.
  delete from public.patterns
  where user_id = v_user and (dismissed_until is null or dismissed_until <= p_today);
  insert into public.patterns (user_id, food_id, symptom, exercise_id, body_part, finding, found_on)
  select v_user, x.food_id, x.symptom, x.exercise_id, x.body_part, x.finding, p_today
  from jsonb_to_recordset(p_patterns) as x (
    food_id uuid, symptom public.symptom, exercise_id uuid, body_part public.body_part,
    finding jsonb
  )
  on conflict on constraint patterns_one_each do update
  set finding = excluded.finding, found_on = excluded.found_on;

  update public.proposals set status = 'expired', decided_on = expires_on
  where user_id = v_user and status = 'open' and expires_on < p_today;
  if p_change is not null then
    insert into public.proposals (user_id, type, change, created_on, expires_on)
    values (
      v_user, (p_change ->> 'type')::public.proposal_type, p_change, p_today, p_expires_on
    );
  end if;
  return true;
end;
$$;

-- Makes an approved change, all or nothing (NFR-5.5). The backend has checked it with the rules of
-- a manual edit; this checks again that everything is still as the user saw it. If not, nothing
-- changes and the proposal is withdrawn (FR-5.7). A second time has no effect.
-- p_target, for calories only: { "protein_g", "carbs_g", "fat_g", "formula_version" }.
create function public.apply_proposal(p_id uuid, p_today date, p_target jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_change jsonb;
  v_before jsonb;
  v_after jsonb;
begin
  select p.change into v_change from public.proposals p
  where p.id = p_id and p.user_id = v_user and p.status = 'open' and p.expires_on >= p_today
  for update;
  if not found then
    return;
  end if;

  case v_change ->> 'type'
    when 'swap_exercise' then
      with changed as (
        update public.plan_exercises e set exercise_id = (v_change ->> 'toExerciseId')::uuid
        from public.plan_days d, public.plans l
        where d.id = e.plan_day_id and l.id = d.plan_id
          and l.user_id = v_user and l.is_active
          and e.exercise_id = (v_change ->> 'fromExerciseId')::uuid
        returning e.plan_day_id, e.position
      )
      select
        jsonb_build_object('exercise_id', v_change -> 'fromExerciseId', 'places', x.places),
        jsonb_build_object('exercise_id', v_change -> 'toExerciseId', 'places', x.places)
      into v_before, v_after
      from (
        select jsonb_agg(jsonb_build_object('day', c.plan_day_id, 'position', c.position)) as places
        from changed c
      ) x
      where x.places is not null;

    when 'lighter_week' then
      select
        jsonb_build_object('plan_id', l.id, 'light_until', l.light_until),
        jsonb_build_object('plan_id', l.id, 'light_until', p_today + 6)
      into v_before, v_after
      from public.plans l
      where l.user_id = v_user and l.is_active and (l.light_until is null or l.light_until < p_today)
      for update;
      update public.plans set light_until = p_today + 6
      where id = (v_after ->> 'plan_id')::uuid;

    when 'watch_food' then
      insert into public.watched_foods (user_id, food_id, symptom, started_on, try_until)
      select v_user, f.id, (v_change ->> 'symptom')::public.symptom, p_today, p_today + 6
      from public.foods f where f.id = (v_change ->> 'foodId')::uuid
      on conflict do nothing
      returning
        '{}'::jsonb,
        jsonb_build_object('food_id', food_id, 'started_on', started_on)
      into v_before, v_after;

    when 'adjust_calories' then
      select to_jsonb(t) - 'user_id' into v_before
      from public.daily_targets t
      where t.user_id = v_user and t.valid_from <= p_today
      order by t.valid_from desc limit 1;
      if v_before -> 'kcal' = v_change -> 'fromKcal' then
        insert into public.daily_targets as t (
          user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version
        )
        values (
          v_user, p_today, (v_change ->> 'toKcal')::integer, (p_target ->> 'protein_g')::integer,
          (p_target ->> 'carbs_g')::integer, (p_target ->> 'fat_g')::integer, true,
          (p_target ->> 'formula_version')::smallint
        )
        on conflict (user_id, valid_from) do update set
          kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g,
          fat_g = excluded.fat_g, is_custom = true, formula_version = excluded.formula_version
        returning to_jsonb(t) - 'user_id' into v_after;
      end if;
  end case;

  if v_after is null then
    update public.proposals
    set status = 'withdrawn', withdrawn_reason = 'changed', decided_on = p_today
    where id = p_id;
    return;
  end if;
  insert into public.change_history (proposal_id, user_id, before, after, applied_on)
  values (p_id, v_user, v_before, v_after, p_today);
  update public.proposals set status = 'applied', decided_on = p_today where id = p_id;
end;
$$;

-- Puts back exactly the values from before (FR-5.10, NFR-5.6), if the same thing wasn't changed
-- again since. Returns whether it did. The 30 days and the calorie limits are checked before.
create function public.undo_proposal(p_id uuid, p_today date)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_type public.proposal_type;
  v_before jsonb;
  v_after jsonb;
  v_target jsonb;
  v_rows integer := 0;
begin
  select p.type, h.before, h.after into v_type, v_before, v_after
  from public.proposals p join public.change_history h on h.proposal_id = p.id
  where p.id = p_id and p.user_id = v_user and p.status = 'applied'
  for update;
  if not found then
    return false;
  end if;

  case v_type
    when 'swap_exercise' then
      -- Every place must still have the new exercise, in the plan that is active now.
      select count(*) into v_rows
      from jsonb_to_recordset(v_after -> 'places') as x (day uuid, position smallint)
      join public.plan_exercises e on e.plan_day_id = x.day and e.position = x.position
      join public.plan_days d on d.id = e.plan_day_id
      join public.plans l on l.id = d.plan_id
      where l.is_active and e.exercise_id = (v_after ->> 'exercise_id')::uuid;
      if v_rows <> jsonb_array_length(v_after -> 'places') then
        return false;
      end if;
      update public.plan_exercises e set exercise_id = (v_before ->> 'exercise_id')::uuid
      from jsonb_to_recordset(v_after -> 'places') as x (day uuid, position smallint)
      where e.plan_day_id = x.day and e.position = x.position;

    when 'lighter_week' then
      update public.plans set light_until = (v_before ->> 'light_until')::date
      where id = (v_after ->> 'plan_id')::uuid and is_active
        and light_until = (v_after ->> 'light_until')::date;
      get diagnostics v_rows = row_count;

    when 'watch_food' then
      delete from public.watched_foods
      where user_id = v_user and food_id = (v_after ->> 'food_id')::uuid
        and started_on = (v_after ->> 'started_on')::date;
      get diagnostics v_rows = row_count;

    when 'adjust_calories' then
      select to_jsonb(t) - 'user_id' into v_target
      from public.daily_targets t
      where t.user_id = v_user and t.valid_from <= p_today
      order by t.valid_from desc limit 1;
      if v_target = v_after then
        -- Days that already passed keep the target they had.
        insert into public.daily_targets (
          user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version
        )
        select v_user, p_today, x.kcal, x.protein_g, x.carbs_g, x.fat_g, x.is_custom, x.formula_version
        from jsonb_to_record(v_before) as x (
          kcal integer, protein_g integer, carbs_g integer, fat_g integer, is_custom boolean,
          formula_version smallint
        )
        on conflict (user_id, valid_from) do update set
          kcal = excluded.kcal, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g,
          fat_g = excluded.fat_g, is_custom = excluded.is_custom,
          formula_version = excluded.formula_version;
        v_rows := 1;
      end if;
  end case;

  if v_rows = 0 then
    return false;
  end if;
  update public.change_history set undone_on = p_today where proposal_id = p_id;
  update public.proposals set status = 'undone', decided_on = p_today where id = p_id;
  return true;
end;
$$;

revoke execute on function
  public.foods_eaten(date, date), public.save_suggestion_run(date, jsonb, jsonb, date),
  public.apply_proposal(uuid, date, jsonb), public.undo_proposal(uuid, date)
  from public, anon, authenticated, service_role;
grant execute on function
  public.foods_eaten(date, date), public.save_suggestion_run(date, jsonb, jsonb, date),
  public.apply_proposal(uuid, date, jsonb), public.undo_proposal(uuid, date)
  to authenticated;
