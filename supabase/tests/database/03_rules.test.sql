-- The rules the database enforces (SRS section 5, D-26 to D-28).
-- 23514 = a CHECK rule refused the value, 23505 = a duplicate, 23502 = a required value is missing.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'u1@test.local'),
  ('00000000-0000-0000-0000-000000000002', 'u2@test.local'),
  ('00000000-0000-0000-0000-000000000003', 'u3@test.local');

-- ---- profiles: height ----------------------------------------------------------------
select lives_ok($$ insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at, height_cm) values ('00000000-0000-0000-0000-000000000001', 'Sana', 'female', '2000-01-01', now(), 120) $$, 'height 120 cm is allowed');
select lives_ok($$ update public.profiles set height_cm = 230 where user_id = '00000000-0000-0000-0000-000000000001' $$, 'height 230 cm is allowed');
select throws_ok($$ update public.profiles set height_cm = 119.9 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'height 119.9 cm is refused');
select throws_ok($$ update public.profiles set height_cm = 230.1 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'height 230.1 cm is refused');

-- ---- profiles: display name (D-27) ----------------------------------------------------
select throws_ok($$ update public.profiles set display_name = '' where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'an empty display name is refused');
select throws_ok($$ update public.profiles set display_name = repeat('a', 51) where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'a 51-character display name is refused');
select lives_ok($$ update public.profiles set display_name = repeat('a', 50) where user_id = '00000000-0000-0000-0000-000000000001' $$, 'a 50-character display name is allowed');

-- ---- profiles: age (FR-0.9, T-4, D-26) -------------------------------------------------
select throws_ok($$ update public.profiles set date_of_birth = current_date - interval '15 years' where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'a 15-year-old is refused (T-4)');
select lives_ok($$ update public.profiles set date_of_birth = (current_date + 1) - interval '16 years' where user_id = '00000000-0000-0000-0000-000000000001' $$, 'turning 16 tomorrow (UTC) is allowed: one day of slack (D-26)');
select throws_ok($$ update public.profiles set date_of_birth = (current_date + 2) - interval '16 years' where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'turning 16 in two days is refused');

-- ---- profiles: target weight (FR-0.13) ------------------------------------------------
select throws_ok($$ update public.profiles set target_weight_kg = 29.9 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'target weight 29.9 kg is refused');
select throws_ok($$ update public.profiles set target_weight_kg = 300.1 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'target weight 300.1 kg is refused');

-- ---- profiles: goal and pace (FR-0.12) ------------------------------------------------
select throws_ok($$ update public.profiles set goal = 'maintain', pace = 'slow' where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'maintain with a pace is refused');
select throws_ok($$ update public.profiles set goal = 'lose', pace = null where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'lose without a pace is refused');
select throws_ok($$ update public.profiles set goal = null, pace = 'slow' where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'a pace without a goal is refused');
select lives_ok($$ update public.profiles set goal = 'lose', pace = 'steady' where user_id = '00000000-0000-0000-0000-000000000001' $$, 'lose with a steady pace is allowed');

-- ---- profiles: onboarding (FR-0.7, FR-0.14) -------------------------------------------
select throws_ok($$ update public.profiles set onboarding_step = 0 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'onboarding step 0 is refused');
select throws_ok($$ update public.profiles set onboarding_step = 8 where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'onboarding step 8 is refused');
select throws_ok($$ update public.profiles set onboarding_completed_at = now() where user_id = '00000000-0000-0000-0000-000000000001' $$, '23514', null, 'onboarding cannot finish with answers missing');
select lives_ok($$ update public.profiles set unit_system = 'metric', activity_level = 'moderate', disclaimer_accepted_at = now(), onboarding_completed_at = now() where user_id = '00000000-0000-0000-0000-000000000001' $$, 'onboarding can finish once every answer and the notice are in');
select throws_ok($$ insert into public.profiles (user_id, display_name, sex, date_of_birth) values ('00000000-0000-0000-0000-000000000002', 'Omar', 'male', '2000-01-01') $$, '23502', null, 'a profile without accepted terms is refused (D-2)');

-- ---- weight_entries (FR-0.23) ----------------------------------------------------------
select throws_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 29.9) $$, '23514', null, 'weight 29.9 kg is refused');
select throws_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 300.1) $$, '23514', null, 'weight 300.1 kg is refused');
select lives_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 80.0) $$, 'a weight entry is allowed');
select throws_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 81.0) $$, '23505', null, 'a second weight on the same day is refused (the backend replaces instead)');
select lives_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-000000000001', '2026-12-01', 79.5) $$, 'a weight on the next day is allowed');

-- ---- daily_targets ---------------------------------------------------------------------
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 2000, -1, 200, 60, 1) $$, '23514', null, 'negative protein is refused');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 1199, 60, 150, 33, 1) $$, '23514', null, 'a calculated target of 1,199 kcal is refused (D-32)');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 1199, 60, 150, 33, true, 1) $$, '23514', null, 'a custom target of 1,199 kcal is refused (D-32)');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 5001, 160, 900, 139, 1) $$, '23514', null, 'a calculated target of 5,001 kcal is refused (D-32)');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 5001, 160, 900, 139, true, 1) $$, '23514', null, 'a custom target of 5,001 kcal is refused (D-9)');
select lives_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, is_custom, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 5000, 160, 900, 139, true, 1) $$, 'a custom target of 5,000 kcal is allowed');
select lives_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-000000000002', '2026-11-30', 1200, 60, 156, 33, 1) $$, 'a calculated target of 1,200 kcal is allowed (D-6 no safe loss)');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-000000000001', '2026-11-30', 2200, 160, 250, 61, 1) $$, '23505', null, 'a second target row for the same day is refused (the backend replaces instead)');

-- ---- gym_preferences (FR-0.18 to FR-0.21, D-27, D-28) -----------------------------------
select throws_ok($$ insert into public.gym_preferences (user_id, trains, days_per_week) values ('00000000-0000-0000-0000-000000000001', false, 3) $$, '23514', null, '"not yet" with training days is refused (D-28)');
select throws_ok($$ insert into public.gym_preferences (user_id, trains, limits_note) values ('00000000-0000-0000-0000-000000000001', false, 'knee') $$, '23514', null, '"not yet" with a limits note is refused (D-28)');
select lives_ok($$ insert into public.gym_preferences (user_id, trains) values ('00000000-0000-0000-0000-000000000001', false) $$, '"not yet" with no details is allowed (T-10)');
select lives_ok($$ insert into public.gym_preferences (user_id, trains) values ('00000000-0000-0000-0000-000000000002', true) $$, 'trains with details still empty is allowed during onboarding (D-28)');
select throws_ok($$ insert into public.gym_preferences (user_id, trains, days_per_week) values ('00000000-0000-0000-0000-000000000003', true, 1) $$, '23514', null, '1 training day a week is refused');
select throws_ok($$ insert into public.gym_preferences (user_id, trains, days_per_week) values ('00000000-0000-0000-0000-000000000003', true, 7) $$, '23514', null, '7 training days a week is refused');
select throws_ok($$ insert into public.gym_preferences (user_id, trains, limits_note) values ('00000000-0000-0000-0000-000000000003', true, repeat('a', 501)) $$, '23514', null, 'a 501-character limits note is refused (D-27)');
select lives_ok($$ insert into public.gym_preferences (user_id, trains, days_per_week, experience, equipment, plan_choice, limits_note) values ('00000000-0000-0000-0000-000000000003', true, 4, 'beginner', 'home_dumbbells', 'suggest', repeat('a', 500)) $$, 'full training details with "suggest" and a 500-character note are allowed (T-11)');

select * from finish();
rollback;
