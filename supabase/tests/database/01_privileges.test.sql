-- Who may use the 4 tables at all (D-30, NFR-0.3, NFR-0.5).
-- Fails if any grant is missing or extra, or if RLS is off on any table.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

-- Exactly these 4 tables: a new table must arrive with its own grants, policies and tests.
select tables_are(
  'public',
  array['daily_targets', 'gym_preferences', 'profiles', 'weight_entries'],
  'public has exactly the 4 Phase 0 tables'
);

-- RLS is on for every table (NFR-0.3).
select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'RLS is on for profiles');
select ok((select relrowsecurity from pg_class where oid = 'public.weight_entries'::regclass), 'RLS is on for weight_entries');
select ok((select relrowsecurity from pg_class where oid = 'public.daily_targets'::regclass), 'RLS is on for daily_targets');
select ok((select relrowsecurity from pg_class where oid = 'public.gym_preferences'::regclass), 'RLS is on for gym_preferences');

-- Signed-in users: exactly SELECT, INSERT and UPDATE. No DELETE (rows go only with the account).
select table_privs_are('public', 'profiles', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: select, insert, update on profiles');
select table_privs_are('public', 'weight_entries', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: select, insert, update on weight_entries');
select table_privs_are('public', 'daily_targets', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: select, insert, update on daily_targets');
select table_privs_are('public', 'gym_preferences', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: select, insert, update on gym_preferences');

-- Not signed in: nothing at all.
select table_privs_are('public', 'profiles', 'anon', array[]::text[], 'anon: no access to profiles');
select table_privs_are('public', 'weight_entries', 'anon', array[]::text[], 'anon: no access to weight_entries');
select table_privs_are('public', 'daily_targets', 'anon', array[]::text[], 'anon: no access to daily_targets');
select table_privs_are('public', 'gym_preferences', 'anon', array[]::text[], 'anon: no access to gym_preferences');

-- The service-role key needs no table access either (account deletion cascades from auth.users).
select table_privs_are('public', 'profiles', 'service_role', array[]::text[], 'service_role: no access to profiles');
select table_privs_are('public', 'weight_entries', 'service_role', array[]::text[], 'service_role: no access to weight_entries');
select table_privs_are('public', 'daily_targets', 'service_role', array[]::text[], 'service_role: no access to daily_targets');
select table_privs_are('public', 'gym_preferences', 'service_role', array[]::text[], 'service_role: no access to gym_preferences');

-- And in practice: a signed-out request is refused outright (42501 = permission denied).
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon is refused on profiles');
select throws_ok('select * from public.weight_entries', '42501', null, 'anon is refused on weight_entries');
select throws_ok('select * from public.daily_targets', '42501', null, 'anon is refused on daily_targets');
select throws_ok('select * from public.gym_preferences', '42501', null, 'anon is refused on gym_preferences');

select * from finish();
rollback;
