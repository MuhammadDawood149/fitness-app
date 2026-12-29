-- Phase 2: who can reach which plans and workouts (NFR-2.6, T2-12), create_plan and save_plan
-- (FR-2.7 to FR-2.10, T2-4) and the rules the gym tables enforce.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

-- The names match packages/shared/src/gym.ts.
select enum_has_labels('public', 'muscle', array['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'core', 'quads', 'hamstrings', 'glutes', 'calves'], 'muscle');
select enum_has_labels('public', 'joint', array['knee', 'lower_back', 'shoulder', 'elbow', 'wrist'], 'joint');
select enum_has_labels('public', 'exercise_type', array['weight_reps', 'bodyweight_reps', 'timed'], 'exercise_type');
select enum_has_labels('public', 'load_type', array['barbell', 'machine', 'dumbbell', 'bodyweight'], 'load_type');
select enum_has_labels('public', 'template_level', array['beginner', 'intermediate'], 'template_level');
select enum_has_labels('public', 'split', array['full_body', 'upper_lower', 'upper_lower_ppl', 'push_pull_legs'], 'split');

-- Setup as the table owner: two system exercises, one of A's, and a template with 2 days.
-- upper_lower on 2 days doesn't exist for real, so it never clashes with the real templates.
insert into public.exercises (id, owner_id, name, primary_muscle, equipment_levels, type, load_type) values
  ('40000000-0000-0000-0000-000000000001', null, 'Zzbench', 'chest', '{full_gym}', 'weight_reps', 'barbell'),
  ('40000000-0000-0000-0000-000000000002', null, 'Zzplank', 'core', '{full_gym,bodyweight}', 'timed', 'bodyweight'),
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Zzsecret', 'chest', '{full_gym}', 'weight_reps', 'barbell');
insert into public.workout_templates (id, name, description, split, days_per_week, equipment, level) values
  ('50000000-0000-0000-0000-000000000001', 'Zzplan', 'test', 'upper_lower', 2, 'full_gym', 'beginner');
insert into public.template_days (id, template_id, position, name) values
  ('51000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 1, 'Upper'),
  ('51000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 2, 'Lower');
insert into public.template_exercises (template_day_id, position, exercise_id, sets, rep_min, rep_max, rest_seconds) values
  ('51000000-0000-0000-0000-000000000001', 1, '40000000-0000-0000-0000-000000000001', 3, 6, 10, 120),
  ('51000000-0000-0000-0000-000000000001', 2, '40000000-0000-0000-0000-000000000002', 3, 20, 40, 90),
  ('51000000-0000-0000-0000-000000000002', 1, '40000000-0000-0000-0000-000000000002', 3, 20, 40, 90);

-- ---- As A: a plan and a workout --------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

create temporary table made as
  select public.create_plan('50000000-0000-0000-0000-000000000001', '{1,4}') as id;
grant select on made to public;

select results_eq(
  $$ select d.position::int, d.name, d.weekday::int, count(*)::int
     from public.plan_days d join public.plan_exercises e on e.plan_day_id = d.id
     where d.plan_id = (select id from made) group by d.id order by d.position $$,
  $$ values (1, 'Upper', 1, 2), (2, 'Lower', 4, 1) $$,
  'FR-2.7: create_plan copies the days and exercises, with their weekdays');
select is(public.create_plan('59999999-0000-0000-0000-000000000001', '{1,4}'), null, 'an unknown template gives null');
select is((select count(*)::int from public.plans where is_active), 1, 'and the old plan stays active');
select throws_ok($$ select public.create_plan('50000000-0000-0000-0000-000000000001', '{1}') $$, '23514', null, 'every day needs a weekday');

insert into public.workout_sessions (id, user_id, plan_day_id, name, session_date, started_at) values
  ('60000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a',
   (select id from public.plan_days where name = 'Lower'), 'Lower', '2026-12-28', '2026-12-28T10:00:00Z');
insert into public.session_sets (id, session_id, exercise_id, set_number, weight_kg, reps, completed_at) values
  ('61000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000001', 1, 45.359, 8, now());
select is((select weight_kg from public.session_sets), 45.359, 'P2-D-7: weights keep 3 decimals');
select lives_ok(
  $$ insert into public.exercises (owner_id, name, primary_muscle, equipment_levels, type, load_type) values ('00000000-0000-0000-0000-00000000000a', 'Zzmine', 'back', '{full_gym}', 'weight_reps', 'machine') $$,
  'FR-2.3: A can add an exercise');

-- ---- As B: nothing of A ----------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is_empty($$ select 1 from public.plans $$, 'T2-12: B cannot read A''s plans');
select is_empty($$ select 1 from public.plan_days $$, 'B cannot read their days');
select is_empty($$ select 1 from public.plan_exercises $$, 'B cannot read their exercises');
select is_empty($$ select 1 from public.workout_sessions $$, 'T2-12: B cannot read A''s workouts');
select is_empty($$ select 1 from public.session_sets $$, 'T2-12: B cannot read A''s sets');
select is_empty($$ select 1 from public.exercises where name in ('Zzsecret', 'Zzmine') $$, 'B cannot read A''s exercises');
select is_empty($$ update public.plans set name = 'x' returning 1 $$, 'B cannot change A''s plan');
select is_empty($$ delete from public.plan_days returning 1 $$, 'B cannot delete A''s days');
select is_empty($$ delete from public.workout_sessions returning 1 $$, 'B cannot delete A''s workouts');
select is_empty($$ update public.session_sets set reps = 1 returning 1 $$, 'B cannot change A''s sets');
select is(public.save_plan((select id from made), 'x', '[]'), false, 'B cannot save A''s plan');
select throws_ok($$ insert into public.plans (user_id, name) values ('00000000-0000-0000-0000-00000000000a', 'x') $$, '42501', null, 'B cannot add a plan for A');
select throws_ok($$ insert into public.plan_days (plan_id, position, name) values ((select id from made), 3, 'x') $$, '42501', null, 'B cannot add a day to A''s plan');
select throws_ok($$ insert into public.workout_sessions (id, user_id, name, session_date, started_at) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 'x', '2026-12-28', now()) $$, '42501', null, 'B cannot add a workout for A');
select throws_ok($$ insert into public.session_sets (id, session_id, exercise_id, set_number, reps, completed_at) values (gen_random_uuid(), '60000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-000000000001', 2, 5, now()) $$, '42501', null, 'B cannot add a set to A''s workout');

insert into public.workout_sessions (id, user_id, name, session_date, started_at) values
  ('60000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Own', '2026-12-28', '2026-12-28T10:00:00Z');
select throws_ok($$ insert into public.session_sets (id, session_id, exercise_id, set_number, reps, completed_at) values (gen_random_uuid(), '60000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-00000000000a', 1, 5, now()) $$, '42501', null, 'B cannot use A''s exercise');

-- System exercises and templates: read only (P2-D-17).
select isnt_empty($$ select 1 from public.template_exercises where template_day_id = '51000000-0000-0000-0000-000000000001' $$, 'B can read templates');
select throws_ok($$ insert into public.exercises (name, primary_muscle, equipment_levels, type, load_type) values ('x', 'back', '{full_gym}', 'weight_reps', 'machine') $$, '42501', null, 'B cannot add a system exercise');
select throws_ok($$ update public.exercises set name = 'x' $$, '42501', null, 'B cannot change exercises');
select throws_ok($$ update public.workout_templates set name = 'x' $$, '42501', null, 'B cannot change templates');

-- The rules of section 4.
create function pg_temp.set_fails(columns text, vals text) returns text language sql as $$
  select format('insert into public.session_sets (id, session_id, exercise_id, completed_at, %s) values (gen_random_uuid(), ''60000000-0000-0000-0000-00000000000b'', ''40000000-0000-0000-0000-000000000001'', now(), %s)', columns, vals);
$$;
select throws_ok(pg_temp.set_fails('set_number, weight_kg, reps', '1, 500.5, 5'), '23514', null, 'weight up to 500 kg');
select throws_ok(pg_temp.set_fails('set_number, weight_kg, reps', '1, 50, 101'), '23514', null, 'reps up to 100');
select throws_ok(pg_temp.set_fails('set_number, seconds', '1, 3601'), '23514', null, 'seconds up to 3,600');
select throws_ok(pg_temp.set_fails('set_number, reps, seconds', '1, 5, 30'), '23514', null, 'not reps and seconds together');
select throws_ok(pg_temp.set_fails('set_number', '1'), '23514', null, 'not neither of them');
select throws_ok($$ update public.workout_sessions set feel = 6 $$, '23514', null, 'feel is 1 to 5');
select throws_ok($$ update public.workout_sessions set finished_at = '2026-12-28T09:00:00Z' $$, '23514', null, 'a workout ends after it starts');

-- ---- The template changes (T2-4) -------------------------------------------------------
reset role;
update public.template_exercises set sets = 9 where template_day_id = '51000000-0000-0000-0000-000000000001';
update public.template_days set name = 'Changed' where id = '51000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select results_eq(
  $$ select d.name, e.sets::int from public.plan_days d join public.plan_exercises e on e.plan_day_id = d.id where d.position = 1 order by e.position $$,
  $$ values ('Upper', 3), ('Upper', 3) $$,
  'T2-4: changing a template does not change A''s plan');

-- ---- save_plan -------------------------------------------------------------------------
-- The two days swap places and weekdays, and a third one is added.
create temporary table old_days as select id, name from public.plan_days;
select is(
  public.save_plan((select id from made), 'My plan', jsonb_build_array(
    jsonb_build_object('id', (select id from old_days where name = 'Lower'), 'name', 'Legs', 'weekday', 1, 'exercises',
      '[{"exercise_id": "40000000-0000-0000-0000-000000000002", "sets": 4, "rep_min": 30, "rep_max": 60, "rest_seconds": 60},
        {"exercise_id": "40000000-0000-0000-0000-00000000000a", "sets": 2, "rep_min": 8, "rep_max": 12, "rest_seconds": 90}]'::jsonb),
    jsonb_build_object('id', (select id from old_days where name = 'Upper'), 'name', 'Upper', 'weekday', 4, 'exercises', '[]'::jsonb),
    '{"name": "Extra", "weekday": null, "exercises": []}'::jsonb)),
  true, 'FR-2.8: A saves the plan');
select lives_ok($$ set constraints all immediate $$, 'days can swap their places and weekdays');
set constraints all deferred;
select results_eq(
  $$ select d.name, d.weekday::int, count(e.id)::int from public.plan_days d left join public.plan_exercises e on e.plan_day_id = d.id group by d.id order by d.position $$,
  $$ values ('Legs', 1, 2), ('Upper', 4, 0), ('Extra', null, 0) $$,
  'with the days in the new order');
select is((select plan_day_id from public.workout_sessions), (select id from old_days where name = 'Lower'), 'a changed day keeps its past workouts');
select throws_ok(
  $$ select public.save_plan((select id from made), 'x', '[{"id": "59999999-0000-0000-0000-000000000001", "name": "x", "exercises": []}]') $$,
  '23514', null, 'a day that is not in the plan is refused');

select is(public.save_plan((select id from made), 'My plan', '[{"name": "Only", "weekday": 2, "exercises": []}]'), true, 'days that are left out are removed');
select results_eq(
  $$ select name, plan_day_id from public.workout_sessions $$, $$ values ('Lower', null::uuid) $$,
  'P2-D-14: the workout stays, with its name');
select throws_ok(
  $$ do $do$ begin
       perform public.save_plan((select id from made), 'x', '[{"name": "x", "weekday": 2, "exercises": []}, {"name": "y", "weekday": 2, "exercises": []}]');
       set constraints all immediate;
     end $do$ $$,
  '23505', null, 'a weekday holds one day');

-- A new plan archives the old one (FR-2.9).
select isnt(public.create_plan('50000000-0000-0000-0000-000000000001', '{2,5}'), null, 'A picks a plan again');
select is((select is_active from public.plans where id = (select id from made)), false, 'FR-2.9: the old plan is archived');
select is((select count(*)::int from public.plans where is_active), 1, 'and only one is active');
select is(public.save_plan((select id from made), 'x', '[]'), false, 'an archived plan cannot be changed');

-- An exercise in use can't be deleted by accident (P2-D-18).
reset role;
select throws_ok(
  $$ do $do$ begin
       delete from public.exercises where id = '40000000-0000-0000-0000-000000000001';
       set constraints all immediate;
     end $do$ $$,
  '23503', null, 'an exercise in use cannot be deleted');

select * from finish();
rollback;
