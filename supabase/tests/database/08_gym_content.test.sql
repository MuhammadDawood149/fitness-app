-- Phase 2: the exercise library and the templates that ship with the app (FR-2.1, FR-2.4).
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test.local');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select cmp_ok((select count(*)::int from public.exercises), '>=', 80, 'FR-2.1: at least 80 exercises, readable by a user');
select is_empty(
  $$ select name from public.exercises where cardinality(how_to) not between 3 and 5 $$,
  'FR-2.1: every exercise has 3 to 5 steps');
select is_empty(
  $$ select name from public.exercises where cardinality(how_to_ur) <> cardinality(how_to) $$,
  'FR-7.9: every step is there in Urdu too');
select is_empty(
  $$ select lower(name) from public.exercises group by lower(name) having count(*) > 1 $$,
  'no exercise is listed twice');
select is_empty(
  $$ select name from public.exercises where 'bodyweight' = any (equipment_levels) and load_type <> 'bodyweight' $$,
  'an exercise for users without equipment needs no weights');
select is_empty(
  $$ select m, e from unnest(enum_range(null::public.muscle)) m, unnest(enum_range(null::public.equipment)) e
     where (select count(*) from public.exercises x where x.primary_muscle = m and e = any (x.equipment_levels)) < 2 $$,
  'FR-2.8: there is always another exercise to swap to');

-- Every template of section 3.1, which includes everything suggestPlan can pick (section 3.2).
select results_eq(
  $$ select equipment::text, split::text, days_per_week::int from public.workout_templates
     group by equipment, split, days_per_week having count(distinct level) = 2 order by 1, 2, 3 $$,
  $$ values
     ('bodyweight', 'full_body', 2), ('bodyweight', 'full_body', 3), ('bodyweight', 'upper_lower', 4),
     ('full_gym', 'full_body', 2), ('full_gym', 'full_body', 3), ('full_gym', 'push_pull_legs', 3),
     ('full_gym', 'push_pull_legs', 6), ('full_gym', 'upper_lower', 4), ('full_gym', 'upper_lower_ppl', 5),
     ('home_dumbbells', 'full_body', 2), ('home_dumbbells', 'full_body', 3), ('home_dumbbells', 'upper_lower', 4) $$,
  'FR-2.4: all templates, each for beginners and intermediates');
select is_empty(
  $$ select t.name from public.workout_templates t
     where (select count(*) from public.template_days d where d.template_id = t.id) <> t.days_per_week $$,
  'P2-D-4: every training day is written out');
select is_empty(
  $$ select d.name from public.template_days d
     where (select count(*) from public.template_exercises e where e.template_day_id = d.id) not between 5 and 7 $$,
  'every day has 5 to 7 exercises');
select is_empty(
  $$ select t.name, x.name
     from public.workout_templates t
     join public.template_days d on d.template_id = t.id
     join public.template_exercises e on e.template_day_id = d.id
     join public.exercises x on x.id = e.exercise_id
     where not t.equipment = any (x.equipment_levels) $$,
  'FR-2.4: a template only needs the equipment it is for');
select is_empty(
  $$ select t.name, x.name
     from public.workout_templates t
     join public.template_days d on d.template_id = t.id
     join public.template_exercises e on e.template_day_id = d.id
     join public.exercises x on x.id = e.exercise_id
     where (t.level = 'beginner' and e.sets <> 3)
       or e.sets not in (3, 4)
       or (e.rep_min, e.rep_max) not in ((6, 10), (10, 15), (20, 40))
       or (x.type = 'timed') <> (e.rep_max = 40)
       or e.rest_seconds <> case when e.rep_max = 10 then 120 else 90 end $$,
  'section 3.1: sets, rep ranges and rest follow the rules');

-- A real template becomes a plan.
select lives_ok(
  $$ select public.create_plan(
       (select id from public.workout_templates where split = 'full_body' and days_per_week = 3 and equipment = 'full_gym' and level = 'beginner'),
       '{1,3,5}') $$,
  'FR-2.7: a user picks Full body A/B');
select results_eq(
  $$ select name, weekday::int from public.plan_days order by position $$,
  $$ values ('Full body A', 1), ('Full body B', 3), ('Full body A', 5) $$,
  'T2-5: on Monday, Wednesday and Friday');

select * from finish();
rollback;
