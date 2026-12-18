-- Row level security: a signed-in user can reach only their own rows (NFR-0.3, T-12 database half).
--
-- A = the user whose data must stay private. B = signed in, trying to reach A's data.
-- C = a user with no rows, used as a target for "write as someone else" attempts.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');

-- Setup runs as the table owner, which RLS does not restrict.
insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at, updated_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Alice', 'female', '2000-01-01', now(), now()),
  ('00000000-0000-0000-0000-00000000000b', 'Bilal', 'male', '2000-01-01', now(), '2000-01-01');
insert into public.weight_entries (user_id, entry_date, weight_kg) values
  ('00000000-0000-0000-0000-00000000000a', '2026-11-30', 60.0),
  ('00000000-0000-0000-0000-00000000000b', '2026-11-30', 80.0);
insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values
  ('00000000-0000-0000-0000-00000000000a', '2026-11-30', 1800, 120, 200, 50, 1),
  ('00000000-0000-0000-0000-00000000000b', '2026-11-30', 2220, 160, 256, 62, 1);
insert into public.gym_preferences (user_id, trains, days_per_week) values
  ('00000000-0000-0000-0000-00000000000a', true, 3),
  ('00000000-0000-0000-0000-00000000000b', false, null);

-- From here on, act as B, exactly as a request with B's sign-in token would.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

-- B cannot read A's rows.
select is_empty($$ select 1 from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a' $$, 'B cannot read A''s profile');
select is_empty($$ select 1 from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000a' $$, 'B cannot read A''s weights');
select is_empty($$ select 1 from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000a' $$, 'B cannot read A''s targets');
select is_empty($$ select 1 from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000a' $$, 'B cannot read A''s gym preferences');

-- B does read their own rows (proves the tests above aren't empty just because nothing works).
select results_eq($$ select user_id from public.profiles $$, $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$, 'B reads exactly their own profile');
select results_eq($$ select user_id from public.weight_entries $$, $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$, 'B reads exactly their own weights');
select results_eq($$ select user_id from public.daily_targets $$, $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$, 'B reads exactly their own targets');
select results_eq($$ select user_id from public.gym_preferences $$, $$ values ('00000000-0000-0000-0000-00000000000b'::uuid) $$, 'B reads exactly their own gym preferences');

-- B's updates to A's rows change nothing (no rows match, so nothing is returned).
select is_empty($$ update public.profiles set display_name = 'Hacked' where user_id = '00000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot change A''s profile');
select is_empty($$ update public.weight_entries set weight_kg = 99 where user_id = '00000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot change A''s weights');
select is_empty($$ update public.daily_targets set kcal = 1900 where user_id = '00000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot change A''s targets');
select is_empty($$ update public.gym_preferences set days_per_week = 6 where user_id = '00000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot change A''s gym preferences');

-- B cannot create rows that belong to someone else (42501 = row-level security violation).
select throws_ok($$ insert into public.profiles (user_id, display_name, sex, date_of_birth, terms_accepted_at) values ('00000000-0000-0000-0000-00000000000c', 'Fake', 'male', '2000-01-01', now()) $$, '42501', null, 'B cannot create a profile for C');
select throws_ok($$ insert into public.weight_entries (user_id, entry_date, weight_kg) values ('00000000-0000-0000-0000-00000000000c', '2026-11-30', 70) $$, '42501', null, 'B cannot add a weight for C');
select throws_ok($$ insert into public.daily_targets (user_id, valid_from, kcal, protein_g, carbs_g, fat_g, formula_version) values ('00000000-0000-0000-0000-00000000000c', '2026-11-30', 1900, 0, 0, 0, 1) $$, '42501', null, 'B cannot add a target for C');
select throws_ok($$ insert into public.gym_preferences (user_id, trains) values ('00000000-0000-0000-0000-00000000000c', false) $$, '42501', null, 'B cannot create gym preferences for C');

-- Nobody can delete rows directly, not even their own (no DELETE grant).
select throws_ok($$ delete from public.profiles where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot delete profiles');
select throws_ok($$ delete from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot delete weights');
select throws_ok($$ delete from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot delete targets');
select throws_ok($$ delete from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot delete gym preferences');

-- B cannot hand their own rows to someone else.
select throws_ok($$ update public.profiles set user_id = '00000000-0000-0000-0000-00000000000c' where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot move their profile to C');
select throws_ok($$ update public.weight_entries set user_id = '00000000-0000-0000-0000-00000000000c' where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot move their weights to C');
select throws_ok($$ update public.daily_targets set user_id = '00000000-0000-0000-0000-00000000000c' where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot move their targets to C');
select throws_ok($$ update public.gym_preferences set user_id = '00000000-0000-0000-0000-00000000000c' where user_id = '00000000-0000-0000-0000-00000000000b' $$, '42501', null, 'B cannot move their gym preferences to C');

-- B can change their own profile, and updated_at moves forward.
select lives_ok($$ update public.profiles set display_name = 'Bilal K' where user_id = '00000000-0000-0000-0000-00000000000b' $$, 'B can change their own profile');
select ok((select updated_at > '2000-01-02'::timestamptz from public.profiles where user_id = '00000000-0000-0000-0000-00000000000b'), 'updated_at is set when a profile changes');

-- Back as the table owner: A's data is exactly as it was.
reset role;
select results_eq($$ select display_name from public.profiles where user_id = '00000000-0000-0000-0000-00000000000a' $$, $$ values ('Alice') $$, 'A''s profile is unchanged');
select results_eq($$ select weight_kg from public.weight_entries where user_id = '00000000-0000-0000-0000-00000000000a' $$, $$ values (60.0::numeric) $$, 'A''s weight is unchanged');
select results_eq($$ select kcal from public.daily_targets where user_id = '00000000-0000-0000-0000-00000000000a' $$, $$ values (1800) $$, 'A''s target is unchanged');
select results_eq($$ select days_per_week from public.gym_preferences where user_id = '00000000-0000-0000-0000-00000000000a' $$, $$ values (3::smallint) $$, 'A''s gym preferences are unchanged');

select * from finish();
rollback;
