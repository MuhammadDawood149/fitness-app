-- Deleting a user removes every row they own (FR-0.24, T-13 database half).
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'd@test.local');
insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at) values
  ('00000000-0000-0000-0000-00000000000d', 'Dua', 'female', '2000-01-01', now());
insert into public.weight_entries (user_id, entry_date, weight_kg) values
  ('00000000-0000-0000-0000-00000000000d', '2026-11-30', 60.0);
insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values
  ('00000000-0000-0000-0000-00000000000d', '2026-11-30', 1800, 120, 200, 50, 1);
insert into public.gym_preferences (user_id, trains) values
  ('00000000-0000-0000-0000-00000000000d', false);

-- Phase 1: their own food, logged and marked as a favourite.
insert into public.foods (id, owner_id, name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values
  ('10000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', 'Zzdua soup', 50, 2, 5, 2, 'user');
insert into public.food_servings (food_id, name, grams, is_default) values
  ('10000000-0000-0000-0000-00000000000d', '1 bowl', 250, true);
insert into public.log_entries (id, user_id, food_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g) values
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-00000000000d', '2026-12-28', 'lunch', 250, 'Zzdua soup', 50, 2, 5, 2, 125, 5, 12.5, 5);
insert into public.favourite_foods (user_id, food_id) values
  ('00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-00000000000d');

-- Phase 2: their own exercise, used in their plan and in a workout.
insert into public.exercises (id, owner_id, name, primary_muscle, equipment_levels, type, load_type) values
  ('40000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', 'Zzdua lift', 'back', '{full_gym}', 'weight_reps', 'barbell');
insert into public.plans (id, user_id, name) values
  ('52000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', 'Zzdua plan');
insert into public.plan_days (id, plan_id, position, name) values
  ('53000000-0000-0000-0000-00000000000d', '52000000-0000-0000-0000-00000000000d', 1, 'Day');
insert into public.plan_exercises (plan_day_id, position, exercise_id, sets, rep_min, rep_max) values
  ('53000000-0000-0000-0000-00000000000d', 1, '40000000-0000-0000-0000-00000000000d', 3, 8, 12);
insert into public.workout_sessions (id, user_id, plan_day_id, name, session_date, started_at) values
  ('60000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', '53000000-0000-0000-0000-00000000000d', 'Day', '2026-12-28', now());
insert into public.session_sets (id, session_id, exercise_id, set_number, reps, completed_at) values
  (gen_random_uuid(), '60000000-0000-0000-0000-00000000000d', '40000000-0000-0000-0000-00000000000d', 1, 8, now());

-- Phase 3: a check-in with a symptom and pain from that workout, a measurement and water.
insert into public.check_ins (user_id, check_date, energy, sleep_hours, sleep_quality, mood) values
  ('00000000-0000-0000-0000-00000000000d', '2026-12-28', 3, 7.5, 3, 3);
insert into public.check_in_symptoms (user_id, check_date, symptom, severity) values
  ('00000000-0000-0000-0000-00000000000d', '2026-12-28', 'bloating', 'mild');
insert into public.check_in_pain (user_id, check_date, body_part, level, during_workout, session_id) values
  ('00000000-0000-0000-0000-00000000000d', '2026-12-28', 'knee', 3, true, '60000000-0000-0000-0000-00000000000d');
insert into public.measurements (user_id, measured_on, waist_cm) values ('00000000-0000-0000-0000-00000000000d', '2026-12-28', 81.3);
insert into public.water_logs (user_id, log_date, glasses, goal_glasses) values ('00000000-0000-0000-0000-00000000000d', '2026-12-28', 3, 8);

-- Phase 5: a pattern, an applied proposal with its history, a watched food and settings.
insert into public.patterns (user_id, food_id, symptom, finding, found_on) values ('00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-00000000000d', 'bloating', '{}', '2026-12-28');
insert into public.proposals (id, user_id, type, change, status, created_on, expires_on, decided_on) values
  ('70000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', 'lighter_week', '{"type": "lighter_week"}', 'applied', '2026-12-28', '2027-01-11', '2026-12-28');
insert into public.change_history (proposal_id, user_id, before, after, applied_on) values
  ('70000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000d', '{}', '{}', '2026-12-28');
insert into public.watched_foods (user_id, food_id, symptom, started_on, try_until) values
  ('00000000-0000-0000-0000-00000000000d', '10000000-0000-0000-0000-00000000000d', 'bloating', '2026-12-28', '2027-01-03');
insert into public.suggestion_settings (user_id) values ('00000000-0000-0000-0000-00000000000d');

-- Phase 6: a message to the team.
insert into public.feedback (user_id, message, app_version) values
  ('00000000-0000-0000-0000-00000000000d', 'Nice', '0.1.0');

-- T6-10: the export has the rows of every table, except the templates, which are nobody's.
-- A new table that is forgotten in the export fails here.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
create temp table exported as select key, value from jsonb_each(public.export_my_data());
reset role;
select set_eq(
  $$ select key from exported where jsonb_array_length(value) > 0 $$,
  $$ select tablename::text from pg_tables where schemaname = 'public'
     and tablename not in ('workout_templates', 'template_days', 'template_exercises') $$,
  'T6-10: every table is in the export'
);

-- Before: one row in each table.
select results_eq($$ select count(*)::int from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a profile');
select results_eq($$ select count(*)::int from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a weight entry');
select results_eq($$ select count(*)::int from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a target');
select results_eq($$ select count(*)::int from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has gym preferences');

-- Delete the sign-in, as DELETE /account will.
delete from auth.users where id = '00000000-0000-0000-0000-00000000000d';
select lives_ok($$ set constraints all immediate $$, 'nothing is left that points to a deleted row');

-- After: nothing left anywhere.
select is_empty($$ select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s sign-in is gone');
select is_empty($$ select 1 from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s profile is gone');
select is_empty($$ select 1 from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s weights are gone');
select is_empty($$ select 1 from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s targets are gone');
select is_empty($$ select 1 from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s gym preferences are gone');

select is_empty($$ select 1 from public.foods where owner_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s foods are gone');
select is_empty($$ select 1 from public.food_servings where food_id = '10000000-0000-0000-0000-00000000000d' $$, 'and their servings');
select is_empty($$ select 1 from public.log_entries where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s log entries are gone');
select is_empty($$ select 1 from public.favourite_foods where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s favourites are gone');

select is_empty($$ select 1 from public.exercises where owner_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s exercises are gone');
select is_empty($$ select 1 from public.plans where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s plans are gone');
select is_empty($$ select 1 from public.plan_days where id = '53000000-0000-0000-0000-00000000000d' $$, 'and their days');
select is_empty($$ select 1 from public.plan_exercises where plan_day_id = '53000000-0000-0000-0000-00000000000d' $$, 'and their exercises');
select is_empty($$ select 1 from public.workout_sessions where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s workouts are gone');
select is_empty($$ select 1 from public.session_sets where session_id = '60000000-0000-0000-0000-00000000000d' $$, 'and their sets');
select is_empty($$ select 1 from public.measurements where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s measurements are gone');
select is_empty($$ select 1 from public.check_ins where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s check_ins are gone');
select is_empty($$ select 1 from public.check_in_symptoms where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s check_in_symptoms are gone');
select is_empty($$ select 1 from public.check_in_pain where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s check_in_pain are gone');
select is_empty($$ select 1 from public.water_logs where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s water_logs are gone');
select is_empty($$ select 1 from public.patterns where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s patterns are gone');
select is_empty($$ select 1 from public.proposals where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s proposals are gone');
select is_empty($$ select 1 from public.change_history where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s change_history are gone');
select is_empty($$ select 1 from public.watched_foods where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s watched_foods are gone');
select is_empty($$ select 1 from public.suggestion_settings where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s suggestion_settings are gone');
select is_empty($$ select 1 from public.feedback where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s feedback is gone');

select * from finish();
rollback;
