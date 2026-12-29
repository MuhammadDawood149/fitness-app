-- Phase 2: save_session and exercise_progress (FR-2.13, FR-2.19, FR-2.20, T2-7, T2-12).
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
insert into public.exercises (id, name, primary_muscle, equipment_levels, type, load_type) values
  ('40000000-0000-0000-0000-000000000001', 'Zzbench', 'chest', '{full_gym}', 'weight_reps', 'barbell');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

-- save(1, '10:00', '11:00', ...) saves workout 1, from 10:00 to 11:00. Sets: weight, reps, weight, reps ...
create function pg_temp.save(n int, starts text, ends text, sets numeric[]) returns void language sql as $$
  select public.save_session(
    jsonb_build_object(
      'id', '60000000-0000-0000-0000-00000000000' || n, 'plan_day_id', null, 'name', 'Push',
      'session_date', '2026-12-28', 'started_at', '2026-12-28T' || starts || 'Z',
      'finished_at', '2026-12-28T' || ends || 'Z', 'note', null, 'feel', null),
    (select coalesce(jsonb_agg(jsonb_build_object(
       'id', format('6100000%s-0000-0000-0000-00000000000%s', n, i),
       'exercise_id', '40000000-0000-0000-0000-000000000001', 'set_number', i,
       'weight_kg', sets[2 * i - 1], 'reps', sets[2 * i], 'seconds', null,
       'completed_at', '2026-12-28T10:30:00Z')), '[]')
     from generate_series(1, cardinality(sets) / 2) i));
$$;

select pg_temp.save(1, '10:00', '11:00', '{60,4,40,15,40,12}');
select pg_temp.save(1, '10:00', '11:00', '{60,4,40,15,40,12}');
select is((select count(*)::int from public.session_sets), 3, 'T2-7: sending a workout twice saves its sets once');
select pg_temp.save(1, '10:00', '11:00', '{60,4,40,15}');
select is((select count(*)::int from public.session_sets), 2, 'FR-2.20: a set that was removed is gone');
select pg_temp.save(1, '10:00', '11:00', '{60,4,40,15,40,12}');

select throws_ok($$ select pg_temp.save(1, '10:00', '11:00', '{60,4,501,5}') $$, '23514', null, 'a workout with a wrong set is refused');
select is((select count(*)::int from public.session_sets), 3, 'and what was saved before stays');

select pg_temp.save(2, '12:00', '13:00', '{62.5,3}');
select pg_temp.save(3, '14:00', null, '{100,5}');

select results_eq(
  $$ select last_sets #>> '{0,weightKg}', jsonb_array_length(last_sets), jsonb_array_length(second_last_sets) from public.exercise_progress(null) $$,
  $$ values ('62.500', 1, 3) $$,
  'FR-2.13: the last two finished workouts, without the one that is going on');
select results_eq(
  $$ select (b ->> 'weightKg')::numeric, (b ->> 'reps')::int from public.exercise_progress(null) p, jsonb_array_elements(p.best_sets) b order by 1, 2 $$,
  $$ values (40.0, 12), (40.0, 15), (60.0, 4), (62.5, 3) $$,
  'FR-2.23: the most reps at each weight, and the most up to 12');
select results_eq(
  $$ select jsonb_array_length(last_sets), second_last_sets from public.exercise_progress('2026-12-28T12:00:00Z') $$,
  $$ values (3, '[]'::jsonb) $$,
  'only workouts before a moment');
select is_empty($$ select 1 from public.exercise_progress('2026-12-28T10:00:00Z') $$, 'nothing before the first one');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty($$ select 1 from public.exercise_progress(null) $$, 'T2-12: B sees nothing of A''s progress');
select throws_ok($$ select pg_temp.save(1, '10:00', '11:00', '{}') $$, '42501', null, 'T2-12: B cannot overwrite A''s workout');

select * from finish();
rollback;
