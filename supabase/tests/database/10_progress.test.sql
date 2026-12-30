-- Phase 3: check-ins, measurements, water, and the functions behind them (NFR-3.6, T3-8, T3-9).
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

insert into public.workout_sessions (id, user_id, name, session_date, started_at, finished_at) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Push', '2026-12-27', '2026-12-27T10:00Z', '2026-12-27T11:00Z'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Pull', '2026-12-28', '2026-12-28T10:00Z', null);

create function pg_temp.save(energy int, sleep numeric, symptoms jsonb, pains jsonb) returns void language sql as $$
  select public.save_check_in('2026-12-28',
    jsonb_build_object('energy', energy, 'sleep_hours', sleep, 'sleep_quality', 4, 'mood', 5, 'note', null),
    symptoms, pains);
$$;

-- Saving, and saving again
select pg_temp.save(3, 7.5, '[{"symptom": "bloating", "severity": "mild"}, {"symptom": "nausea", "severity": "strong"}]',
  '[{"body_part": "knee", "side": "left", "level": 3, "during_workout": true, "session_id": "60000000-0000-0000-0000-000000000001"}]');
select results_eq('select energy, sleep_hours, mood from public.check_ins', 'values (3::smallint, 7.5, 5::smallint)', 'FR-3.8: the ratings are saved');
select is((select count(*)::int from public.check_in_symptoms), 2, 'FR-3.9: with the symptoms');
select is((select session_id from public.check_in_pain), '60000000-0000-0000-0000-000000000001'::uuid, 'FR-3.10: and the pain, with its workout');

select pg_temp.save(5, 8, '[{"symptom": "acidity", "severity": "mild"}]', '[]');
select results_eq('select energy from public.check_ins', 'values (5::smallint)', 'T3-8: saving again replaces that day, no duplicate');
select results_eq('select symptom from public.check_in_symptoms', $$ values ('acidity'::public.symptom) $$, 'also the symptoms');
select is_empty('select 1 from public.check_in_pain', 'and the pain');

select pg_temp.save(5, 8, '[]',
  '[{"body_part": "neck", "side": null, "level": 3, "during_workout": true, "session_id": "60000000-0000-0000-0000-00000000000f"}]');
select is((select session_id from public.check_in_pain), null, 'an unknown workout is left out, the pain stays');

select throws_ok($$ select pg_temp.save(6, 8, '[]', '[]') $$, '23514', null, 'energy above 5 is refused');
select throws_ok($$ select pg_temp.save(5, 7.2, '[]', '[]') $$, '23514', null, 'sleep is in half hours');
select throws_ok($$ select pg_temp.save(5, 14.5, '[]', '[]') $$, '23514', null, 'at most 14 hours');
select throws_ok($$ select pg_temp.save(5, 8, '[{"symptom": "headache", "severity": "mild"}]', '[]') $$, '22P02', null, 'only the fixed symptoms');
select throws_ok($$ select pg_temp.save(5, 8, '[]', '[{"body_part": "knee", "side": null, "level": 11, "during_workout": false}]') $$, '23514', null, 'pain above 10 is refused');
select throws_ok(
  $$ select pg_temp.save(5, 8, '[]', '[{"body_part": "knee", "side": null, "level": 1, "during_workout": false}, {"body_part": "knee", "side": null, "level": 2, "during_workout": false}]') $$,
  '23505', null, 'each place once, also without a side');
select is((select count(*)::int from public.check_in_pain), 1, 'and after all these the saved check-in is as it was');

-- Measurements and water
insert into public.measurements (user_id, measured_on, waist_cm) values ('00000000-0000-0000-0000-00000000000a', '2026-12-28', 81.3);
select is((select waist_cm from public.measurements), 81.3, 'T3-12: a waist of 81.3 cm');
select throws_ok($$ insert into public.measurements (user_id, measured_on, waist_cm) values ('00000000-0000-0000-0000-00000000000a', '2026-12-27', 9) $$, '23514', null, 'below 10 cm is refused');
select throws_ok($$ insert into public.measurements (user_id, measured_on) values ('00000000-0000-0000-0000-00000000000a', '2026-12-27') $$, '23514', null, 'an empty row is refused');
insert into public.water_logs (user_id, log_date, glasses, goal_glasses) values ('00000000-0000-0000-0000-00000000000a', '2026-12-28', 3, 8);
select throws_ok($$ update public.water_logs set glasses = 31 $$, '23514', null, 'at most 30 glasses');

-- The days for the streaks, and the weights
insert into public.weight_entries (user_id, entry_date, weight_kg) values
  ('00000000-0000-0000-0000-00000000000a', '2026-12-28', 79.5),
  ('00000000-0000-0000-0000-00000000000a', '2026-12-20', 80);
select is(public.all_weights(), '[{"date": "2026-12-20", "weightKg": 80.0}, {"date": "2026-12-28", "weightKg": 79.5}]'::jsonb, 'FR-3.2: all weights, oldest first');
insert into public.log_entries (id, user_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g, deleted_at)
select gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', d, 'lunch', 100, 'Zzfood', 100, 1, 1, 1, 100, 1, 1, 1, deleted
from (values ('2026-12-26'::date, null::timestamptz), ('2026-12-26', null), ('2026-12-27', now())) x (d, deleted);
select is(public.active_days(),
  '{"food": ["2026-12-26"], "check_in": ["2026-12-28"], "workout": ["2026-12-27"]}'::jsonb,
  'FR-3.16: each day once, without deleted food and the workout that is going on');

insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Ali', 'male', '2000-01-01', now());
select is((select weight_display::text from public.profiles), 'number', 'FR-3.4: at first the weight is shown');

-- T3-9: B sees and changes nothing of A
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select 1 from public.check_ins', 'T3-9: B sees no check-ins of A');
select is_empty('select 1 from public.check_in_symptoms union all select 1 from public.check_in_pain', 'nor symptoms or pain');
select is_empty('select 1 from public.measurements', 'nor measurements');
select is_empty('select 1 from public.water_logs', 'nor water');
select is(public.active_days(), '{"food": [], "check_in": [], "workout": []}'::jsonb, 'nor active days');
select is(public.all_weights(), '[]'::jsonb, 'nor weights');
select throws_ok($$ insert into public.check_ins (user_id, check_date, energy, sleep_hours, sleep_quality, mood) values ('00000000-0000-0000-0000-00000000000a', '2026-12-01', 3, 7, 3, 3) $$, '42501', null, 'B cannot add a check-in for A');
select pg_temp.save(3, 7, '[]', '[{"body_part": "knee", "side": null, "level": 3, "during_workout": true, "session_id": "60000000-0000-0000-0000-000000000001"}]');
select is((select session_id from public.check_in_pain), null, 'B cannot link to a workout of A');
select throws_ok($$ update public.check_in_pain set session_id = '60000000-0000-0000-0000-000000000001' $$, '42501', null, 'also not directly');

select * from finish();
rollback;
