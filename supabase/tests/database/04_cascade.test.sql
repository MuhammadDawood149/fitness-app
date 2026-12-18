-- Deleting a user removes every row they own (FR-0.24, T-13 database half).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'd@test.local');
insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at) values
  ('00000000-0000-0000-0000-00000000000d', 'Dua', 'female', '2000-01-01', now());
insert into public.weight_entries (user_id, entry_date, weight_kg) values
  ('00000000-0000-0000-0000-00000000000d', '2026-11-30', 60.0);
insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values
  ('00000000-0000-0000-0000-00000000000d', '2026-11-30', 1800, 120, 200, 50, 1);
insert into public.gym_preferences (user_id, trains) values
  ('00000000-0000-0000-0000-00000000000d', false);

-- Before: one row in each table.
select results_eq($$ select count(*)::int from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a profile');
select results_eq($$ select count(*)::int from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a weight entry');
select results_eq($$ select count(*)::int from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has a target');
select results_eq($$ select count(*)::int from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000d' $$, array[1], 'D has gym preferences');

-- Delete the sign-in, as DELETE /account will.
delete from auth.users where id = '00000000-0000-0000-0000-00000000000d';

-- After: nothing left anywhere.
select is_empty($$ select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s sign-in is gone');
select is_empty($$ select 1 from public.profiles where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s profile is gone');
select is_empty($$ select 1 from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s weights are gone');
select is_empty($$ select 1 from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s targets are gone');
select is_empty($$ select 1 from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000d' $$, 'D''s gym preferences are gone');

select * from finish();
rollback;
