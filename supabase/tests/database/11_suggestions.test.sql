-- Phase 5: patterns, proposals, applying and undoing them (NFR-5.5, NFR-5.6, NFR-5.10).
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into public.foods (id, name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values
  ('10000000-0000-0000-0000-000000000001', 'Zzchana', 100, 1, 1, 1, 'pk');
insert into public.exercises (id, name, primary_muscle, equipment_levels, type, load_type) values
  ('40000000-0000-0000-0000-000000000001', 'Zzsquat', 'quads', '{full_gym}', 'weight_reps', 'barbell'),
  ('40000000-0000-0000-0000-000000000002', 'Zzhinge', 'hamstrings', '{full_gym}', 'weight_reps', 'barbell'),
  ('40000000-0000-0000-0000-000000000003', 'Zzbench', 'chest', '{full_gym}', 'weight_reps', 'barbell');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

insert into public.plans (id, user_id, name) values
  ('52000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Plan');
insert into public.plan_days (id, plan_id, position, name) values
  ('53000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000001', 1, 'A'),
  ('53000000-0000-0000-0000-000000000002', '52000000-0000-0000-0000-000000000001', 2, 'B');
insert into public.plan_exercises (plan_day_id, position, exercise_id, sets, rep_min, rep_max) values
  ('53000000-0000-0000-0000-000000000001', 1, '40000000-0000-0000-0000-000000000001', 3, 8, 12),
  ('53000000-0000-0000-0000-000000000001', 2, '40000000-0000-0000-0000-000000000003', 3, 8, 12),
  ('53000000-0000-0000-0000-000000000002', 1, '40000000-0000-0000-0000-000000000001', 4, 6, 8);
insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version) values
  ('00000000-0000-0000-0000-00000000000a', '2026-12-01', 2000, 150, 200, 60, false, 1);

create function pg_temp.propose(id uuid, change jsonb) returns void language sql as $$
  insert into public.proposals (id, user_id, type, change, created_on, expires_on)
  values (id, (select auth.uid()), (change ->> 'type')::public.proposal_type, change, '2026-12-28', '2027-01-11');
$$;
create function pg_temp.state(id uuid) returns text language sql as $$
  select concat_ws(' ', p.status, p.withdrawn_reason) from public.proposals p where p.id = $1;
$$;
create function pg_temp.plan() returns text[] language sql as $$
  select array_agg(e.exercise_id || ' ' || e.sets order by d.position, e.position)
  from public.plan_exercises e join public.plan_days d on d.id = e.plan_day_id;
$$;
create temp table before as select pg_temp.plan() as plan;

-- The daily run
select ok(public.save_suggestion_run('2026-12-28',
  '[{"food_id": "10000000-0000-0000-0000-000000000001", "symptom": "bloating", "finding": {"n": 1}},
    {"exercise_id": "40000000-0000-0000-0000-000000000001", "body_part": "knee", "finding": {"n": 2}}]',
  '{"type": "lighter_week"}', '2027-01-11'), 'FR-5.1: the first run of the day is saved');
select is((select count(*)::int from public.patterns), 2, 'with its patterns');
select is((select type::text || ' ' || status from public.proposals), 'lighter_week open', 'and one proposal');
select ok(not public.save_suggestion_run('2026-12-28', '[]', '{"type": "lighter_week"}', '2027-01-11'), 'a second run on that day does nothing');
select is((select count(*)::int from public.proposals), 1, 'FR-5.9: so there is still one proposal');

update public.patterns set dismissed_until = '2027-01-27' where symptom = 'bloating';
select ok(public.save_suggestion_run('2026-12-29',
  '[{"food_id": "10000000-0000-0000-0000-000000000001", "symptom": "bloating", "finding": {"n": 3}}]', null, null), 'the next day it runs again');
select results_eq('select finding ->> ''n'', dismissed_until from public.patterns', $$ values ('3', '2027-01-27'::date) $$,
  'FR-5.3: "not related" is remembered, and what is not found any more is gone');
select ok(public.save_suggestion_run('2027-01-12', '[]', null, null), 'two weeks later');
select is((select status::text || ' ' || decided_on from public.proposals), 'expired 2027-01-11', 'FR-5.8: the unanswered proposal has expired');
update public.suggestion_settings set enabled = false;
select ok(not public.save_suggestion_run('2027-01-13', '[]', '{"type": "lighter_week"}', '2027-01-27'), 'T5-12: no run when suggestions are off');

-- T5-6: a swap, everywhere in the plan, and back
select pg_temp.propose('70000000-0000-0000-0000-000000000001',
  '{"type": "swap_exercise", "fromExerciseId": "40000000-0000-0000-0000-000000000001", "toExerciseId": "40000000-0000-0000-0000-000000000002"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000001', '2026-12-28', null);
select is(pg_temp.state('70000000-0000-0000-0000-000000000001'), 'applied', 'T5-6: the swap is applied');
select is(pg_temp.plan(), array[
  '40000000-0000-0000-0000-000000000002 3', '40000000-0000-0000-0000-000000000003 3', '40000000-0000-0000-0000-000000000002 4'
], 'on both days, with the same sets');
select is((select jsonb_array_length(before -> 'places') from public.change_history), 2, 'and written in the change history');
select public.apply_proposal('70000000-0000-0000-0000-000000000001', '2026-12-28', null);
select is((select count(*)::int from public.change_history), 1, 'applying it twice has no extra effect');
select ok(public.undo_proposal('70000000-0000-0000-0000-000000000001', '2026-12-29'), 'it can be undone');
select is(pg_temp.plan(), (select plan from before), 'NFR-5.6: the plan is exactly as before');
select is(pg_temp.state('70000000-0000-0000-0000-000000000001'), 'undone', 'and the proposal says so');
select ok(not public.undo_proposal('70000000-0000-0000-0000-000000000001', '2026-12-29'), 'a second undo does nothing');

-- Undo after the plan was changed again
select pg_temp.propose('70000000-0000-0000-0000-000000000002',
  '{"type": "swap_exercise", "fromExerciseId": "40000000-0000-0000-0000-000000000001", "toExerciseId": "40000000-0000-0000-0000-000000000002"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000002', '2026-12-28', null);
update public.plan_exercises set exercise_id = '40000000-0000-0000-0000-000000000003'
where plan_day_id = '53000000-0000-0000-0000-000000000002';
select ok(not public.undo_proposal('70000000-0000-0000-0000-000000000002', '2026-12-29'), 'FR-5.10: no undo when one of the places was changed since');
select is((select count(*)::int from public.plan_exercises where exercise_id = '40000000-0000-0000-0000-000000000002'), 1, 'and nothing was half undone');

-- What is no longer there is withdrawn
select pg_temp.propose('70000000-0000-0000-0000-000000000003',
  '{"type": "swap_exercise", "fromExerciseId": "40000000-0000-0000-0000-000000000001", "toExerciseId": "40000000-0000-0000-0000-000000000002"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000003', '2026-12-28', null);
select is(pg_temp.state('70000000-0000-0000-0000-000000000003'), 'withdrawn changed', 'FR-5.7: a swap of an exercise that left the plan is withdrawn');

-- A lighter week
select pg_temp.propose('70000000-0000-0000-0000-000000000004', '{"type": "lighter_week"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000004', '2026-12-28', null);
select is((select light_until from public.plans), '2027-01-03'::date, 'a lighter week is 7 days');
select pg_temp.propose('70000000-0000-0000-0000-000000000005', '{"type": "lighter_week"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000005', '2026-12-29', null);
select is(pg_temp.state('70000000-0000-0000-0000-000000000005'), 'withdrawn changed', 'not a second one during it');
select ok(public.undo_proposal('70000000-0000-0000-0000-000000000004', '2026-12-29'), 'it can be undone');
select is((select light_until from public.plans), null, 'and is gone');

-- Watching a food
select pg_temp.propose('70000000-0000-0000-0000-000000000006',
  '{"type": "watch_food", "foodId": "10000000-0000-0000-0000-000000000001", "symptom": "bloating"}');
select public.apply_proposal('70000000-0000-0000-0000-000000000006', '2026-12-28', null);
select results_eq('select symptom::text, try_until from public.watched_foods', $$ values ('bloating', '2027-01-03'::date) $$, 'a food is watched, with a try of 7 days');
select ok(public.undo_proposal('70000000-0000-0000-0000-000000000006', '2026-12-29'), 'it can be undone');
select is_empty('select 1 from public.watched_foods', 'and is not watched any more');

-- The calorie target
select pg_temp.propose('70000000-0000-0000-0000-000000000007', '{"type": "adjust_calories", "fromKcal": 2000, "toKcal": 1900}');
select throws_ok(
  $$ select public.apply_proposal('70000000-0000-0000-0000-000000000007', '2026-12-28', '{"protein_g": 150, "carbs_g": -1, "fat_g": 60, "formula_version": 1}') $$,
  '23514', null, 'T5-10: a failure halfway');
select is(pg_temp.state('70000000-0000-0000-0000-000000000007'), 'open', 'leaves the proposal open');
select is((select count(*)::int from public.daily_targets), 1, 'and the targets as they were');
select public.apply_proposal('70000000-0000-0000-0000-000000000007', '2026-12-28', '{"protein_g": 150, "carbs_g": 180, "fat_g": 58, "formula_version": 1}');
select results_eq('select kcal, is_custom from public.daily_targets order by valid_from', 'values (2000, false), (1900, true)', 'then it works: a custom target from today');
select ok(public.undo_proposal('70000000-0000-0000-0000-000000000007', '2026-12-30'), 'undone two days later');
select results_eq('select valid_from, kcal, carbs_g, is_custom from public.daily_targets order by valid_from desc limit 1',
  $$ values ('2026-12-30'::date, 2000, 200, false) $$, 'NFR-5.6: exactly the old values, from that day');
select pg_temp.propose('70000000-0000-0000-0000-000000000008', '{"type": "adjust_calories", "fromKcal": 2500, "toKcal": 2400}');
select public.apply_proposal('70000000-0000-0000-0000-000000000008', '2026-12-30', '{"protein_g": 150, "carbs_g": 180, "fat_g": 58, "formula_version": 1}');
select is(pg_temp.state('70000000-0000-0000-0000-000000000008'), 'withdrawn changed', 'T5-7: withdrawn when the target is not the one that was shown');

-- What was eaten: each food once a day, without deleted entries
insert into public.log_entries (id, user_id, food_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g, deleted_at)
select gen_random_uuid(), (select auth.uid()), '10000000-0000-0000-0000-000000000001', d, 'lunch', 100, 'Zzchana', 100, 1, 1, 1, 100, 1, 1, 1, deleted
from (values ('2026-12-26'::date, null::timestamptz), ('2026-12-26', null), ('2026-12-27', now())) x (d, deleted);
select is(public.foods_eaten('2026-12-01', '2026-12-28'),
  '[{"date": "2026-12-26", "foodId": "10000000-0000-0000-0000-000000000001", "foodName": "Zzchana"}]'::jsonb, 'foods_eaten');

-- T5-15: B sees and changes nothing of A
select pg_temp.propose('70000000-0000-0000-0000-000000000009', '{"type": "lighter_week"}');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select 1 from public.proposals', 'T5-15: B sees no proposals of A');
select is_empty('select 1 from public.change_history union all select 1 from public.watched_foods union all select 1 from public.patterns union all select 1 from public.suggestion_settings', 'nor anything else');
select public.apply_proposal('70000000-0000-0000-0000-000000000009', '2026-12-28', null);
select ok(not public.undo_proposal('70000000-0000-0000-0000-000000000002', '2026-12-28'), 'B cannot undo a change of A');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(pg_temp.state('70000000-0000-0000-0000-000000000009'), 'open', 'nor approve a proposal of A');

select * from finish();
rollback;
