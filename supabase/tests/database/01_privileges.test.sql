-- Who may use each table at all (D-30, NFR-0.3, NFR-0.5).
-- Fails if any grant is missing or extra, or if RLS is off on any table.
begin;
create extension if not exists pgtap with schema extensions;
select plan(132);

-- Exactly these tables: a new table must arrive with its own grants, policies and tests.
select tables_are(
  'public',
  array[
    'daily_targets', 'gym_preferences', 'profiles', 'weight_entries',
    'favourite_foods', 'food_servings', 'foods', 'log_entries',
    'exercises', 'workout_templates', 'template_days', 'template_exercises',
    'plans', 'plan_days', 'plan_exercises', 'workout_sessions', 'session_sets',
    'measurements', 'check_ins', 'check_in_symptoms', 'check_in_pain', 'water_logs',
    'patterns', 'proposals', 'change_history', 'watched_foods', 'suggestion_settings',
    'feedback'
  ],
  'public has exactly the tables of Phases 0 to 3, 5 and 6'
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

-- Phase 1: the food tables. Users may also delete here (P1-D-6).
select ok((select relrowsecurity from pg_class where oid = 'public.foods'::regclass), 'RLS is on for foods');
select table_privs_are('public', 'foods', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on foods');
select table_privs_are('public', 'foods', 'anon', array[]::text[], 'anon: no access to foods');
select table_privs_are('public', 'foods', 'service_role', array[]::text[], 'service_role: no access to foods');
select ok((select relrowsecurity from pg_class where oid = 'public.food_servings'::regclass), 'RLS is on for food_servings');
select table_privs_are('public', 'food_servings', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on food_servings');
select table_privs_are('public', 'food_servings', 'anon', array[]::text[], 'anon: no access to food_servings');
select table_privs_are('public', 'food_servings', 'service_role', array[]::text[], 'service_role: no access to food_servings');
select ok((select relrowsecurity from pg_class where oid = 'public.log_entries'::regclass), 'RLS is on for log_entries');
select table_privs_are('public', 'log_entries', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on log_entries');
select table_privs_are('public', 'log_entries', 'anon', array[]::text[], 'anon: no access to log_entries');
select table_privs_are('public', 'log_entries', 'service_role', array[]::text[], 'service_role: no access to log_entries');
select ok((select relrowsecurity from pg_class where oid = 'public.favourite_foods'::regclass), 'RLS is on for favourite_foods');
select table_privs_are('public', 'favourite_foods', 'authenticated', array['DELETE', 'INSERT', 'SELECT'], 'authenticated: delete, insert, select on favourite_foods');
select table_privs_are('public', 'favourite_foods', 'anon', array[]::text[], 'anon: no access to favourite_foods');
select table_privs_are('public', 'favourite_foods', 'service_role', array[]::text[], 'service_role: no access to favourite_foods');

-- Phase 2: the gym tables. Templates are read only (P2-D-17); exercises and plans are never deleted.
select ok((select relrowsecurity from pg_class where oid = 'public.exercises'::regclass), 'RLS is on for exercises');
select table_privs_are('public', 'exercises', 'authenticated', array['INSERT', 'SELECT'], 'authenticated: insert, select on exercises');
select table_privs_are('public', 'exercises', 'anon', array[]::text[], 'anon: no access to exercises');
select table_privs_are('public', 'exercises', 'service_role', array[]::text[], 'service_role: no access to exercises');
select ok((select relrowsecurity from pg_class where oid = 'public.workout_templates'::regclass), 'RLS is on for workout_templates');
select table_privs_are('public', 'workout_templates', 'authenticated', array['SELECT'], 'authenticated: select on workout_templates');
select table_privs_are('public', 'workout_templates', 'anon', array[]::text[], 'anon: no access to workout_templates');
select table_privs_are('public', 'workout_templates', 'service_role', array[]::text[], 'service_role: no access to workout_templates');
select ok((select relrowsecurity from pg_class where oid = 'public.template_days'::regclass), 'RLS is on for template_days');
select table_privs_are('public', 'template_days', 'authenticated', array['SELECT'], 'authenticated: select on template_days');
select table_privs_are('public', 'template_days', 'anon', array[]::text[], 'anon: no access to template_days');
select table_privs_are('public', 'template_days', 'service_role', array[]::text[], 'service_role: no access to template_days');
select ok((select relrowsecurity from pg_class where oid = 'public.template_exercises'::regclass), 'RLS is on for template_exercises');
select table_privs_are('public', 'template_exercises', 'authenticated', array['SELECT'], 'authenticated: select on template_exercises');
select table_privs_are('public', 'template_exercises', 'anon', array[]::text[], 'anon: no access to template_exercises');
select table_privs_are('public', 'template_exercises', 'service_role', array[]::text[], 'service_role: no access to template_exercises');
select ok((select relrowsecurity from pg_class where oid = 'public.plans'::regclass), 'RLS is on for plans');
select table_privs_are('public', 'plans', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: insert, select, update on plans');
select table_privs_are('public', 'plans', 'anon', array[]::text[], 'anon: no access to plans');
select table_privs_are('public', 'plans', 'service_role', array[]::text[], 'service_role: no access to plans');
select ok((select relrowsecurity from pg_class where oid = 'public.plan_days'::regclass), 'RLS is on for plan_days');
select table_privs_are('public', 'plan_days', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on plan_days');
select table_privs_are('public', 'plan_days', 'anon', array[]::text[], 'anon: no access to plan_days');
select table_privs_are('public', 'plan_days', 'service_role', array[]::text[], 'service_role: no access to plan_days');
select ok((select relrowsecurity from pg_class where oid = 'public.plan_exercises'::regclass), 'RLS is on for plan_exercises');
select table_privs_are('public', 'plan_exercises', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on plan_exercises');
select table_privs_are('public', 'plan_exercises', 'anon', array[]::text[], 'anon: no access to plan_exercises');
select table_privs_are('public', 'plan_exercises', 'service_role', array[]::text[], 'service_role: no access to plan_exercises');
select ok((select relrowsecurity from pg_class where oid = 'public.workout_sessions'::regclass), 'RLS is on for workout_sessions');
select table_privs_are('public', 'workout_sessions', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on workout_sessions');
select table_privs_are('public', 'workout_sessions', 'anon', array[]::text[], 'anon: no access to workout_sessions');
select table_privs_are('public', 'workout_sessions', 'service_role', array[]::text[], 'service_role: no access to workout_sessions');
select ok((select relrowsecurity from pg_class where oid = 'public.session_sets'::regclass), 'RLS is on for session_sets');
select table_privs_are('public', 'session_sets', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on session_sets');
select table_privs_are('public', 'session_sets', 'anon', array[]::text[], 'anon: no access to session_sets');
select table_privs_are('public', 'session_sets', 'service_role', array[]::text[], 'service_role: no access to session_sets');

-- Phase 3: measurements, check-ins and water.
select ok((select relrowsecurity from pg_class where oid = 'public.measurements'::regclass), 'RLS is on for measurements');
select table_privs_are('public', 'measurements', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on measurements');
select table_privs_are('public', 'measurements', 'anon', array[]::text[], 'anon: no access to measurements');
select table_privs_are('public', 'measurements', 'service_role', array[]::text[], 'service_role: no access to measurements');
select ok((select relrowsecurity from pg_class where oid = 'public.check_ins'::regclass), 'RLS is on for check_ins');
select table_privs_are('public', 'check_ins', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on check_ins');
select table_privs_are('public', 'check_ins', 'anon', array[]::text[], 'anon: no access to check_ins');
select table_privs_are('public', 'check_ins', 'service_role', array[]::text[], 'service_role: no access to check_ins');
select ok((select relrowsecurity from pg_class where oid = 'public.check_in_symptoms'::regclass), 'RLS is on for check_in_symptoms');
select table_privs_are('public', 'check_in_symptoms', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on check_in_symptoms');
select table_privs_are('public', 'check_in_symptoms', 'anon', array[]::text[], 'anon: no access to check_in_symptoms');
select table_privs_are('public', 'check_in_symptoms', 'service_role', array[]::text[], 'service_role: no access to check_in_symptoms');
select ok((select relrowsecurity from pg_class where oid = 'public.check_in_pain'::regclass), 'RLS is on for check_in_pain');
select table_privs_are('public', 'check_in_pain', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on check_in_pain');
select table_privs_are('public', 'check_in_pain', 'anon', array[]::text[], 'anon: no access to check_in_pain');
select table_privs_are('public', 'check_in_pain', 'service_role', array[]::text[], 'service_role: no access to check_in_pain');
select ok((select relrowsecurity from pg_class where oid = 'public.water_logs'::regclass), 'RLS is on for water_logs');
select table_privs_are('public', 'water_logs', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on water_logs');
select table_privs_are('public', 'water_logs', 'anon', array[]::text[], 'anon: no access to water_logs');
select table_privs_are('public', 'water_logs', 'service_role', array[]::text[], 'service_role: no access to water_logs');

-- Phase 5: suggestions. What was proposed and changed is never deleted.
select ok((select relrowsecurity from pg_class where oid = 'public.patterns'::regclass), 'RLS is on for patterns');
select table_privs_are('public', 'patterns', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on patterns');
select table_privs_are('public', 'patterns', 'anon', array[]::text[], 'anon: no access to patterns');
select table_privs_are('public', 'patterns', 'service_role', array[]::text[], 'service_role: no access to patterns');
select ok((select relrowsecurity from pg_class where oid = 'public.proposals'::regclass), 'RLS is on for proposals');
select table_privs_are('public', 'proposals', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: insert, select, update on proposals');
select table_privs_are('public', 'proposals', 'anon', array[]::text[], 'anon: no access to proposals');
select table_privs_are('public', 'proposals', 'service_role', array[]::text[], 'service_role: no access to proposals');
select ok((select relrowsecurity from pg_class where oid = 'public.change_history'::regclass), 'RLS is on for change_history');
select table_privs_are('public', 'change_history', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: insert, select, update on change_history');
select table_privs_are('public', 'change_history', 'anon', array[]::text[], 'anon: no access to change_history');
select table_privs_are('public', 'change_history', 'service_role', array[]::text[], 'service_role: no access to change_history');
select ok((select relrowsecurity from pg_class where oid = 'public.watched_foods'::regclass), 'RLS is on for watched_foods');
select table_privs_are('public', 'watched_foods', 'authenticated', array['DELETE', 'INSERT', 'SELECT', 'UPDATE'], 'authenticated: delete, insert, select, update on watched_foods');
select table_privs_are('public', 'watched_foods', 'anon', array[]::text[], 'anon: no access to watched_foods');
select table_privs_are('public', 'watched_foods', 'service_role', array[]::text[], 'service_role: no access to watched_foods');
select ok((select relrowsecurity from pg_class where oid = 'public.suggestion_settings'::regclass), 'RLS is on for suggestion_settings');
select table_privs_are('public', 'suggestion_settings', 'authenticated', array['INSERT', 'SELECT', 'UPDATE'], 'authenticated: insert, select, update on suggestion_settings');
select table_privs_are('public', 'suggestion_settings', 'anon', array[]::text[], 'anon: no access to suggestion_settings');
select table_privs_are('public', 'suggestion_settings', 'service_role', array[]::text[], 'service_role: no access to suggestion_settings');

-- Functions: only signed-in users may call them.
select function_privs_are('public', 'is_admin', array[]::text[], 'anon', array[]::text[], 'anon cannot call is_admin');
select function_privs_are('public', 'search_foods', array['text', 'integer']::text[], 'anon', array[]::text[], 'anon cannot call search_foods');
select function_privs_are('public', 'recent_foods', array['integer']::text[], 'anon', array[]::text[], 'anon cannot call recent_foods');
select function_privs_are('public', 'save_food', array['uuid', 'boolean', 'jsonb', 'jsonb']::text[], 'anon', array[]::text[], 'anon cannot call save_food');
select function_privs_are('public', 'create_plan', array['uuid', 'smallint[]']::text[], 'anon', array[]::text[], 'anon cannot call create_plan');
select function_privs_are('public', 'save_plan', array['uuid', 'text', 'jsonb']::text[], 'anon', array[]::text[], 'anon cannot call save_plan');
select function_privs_are('public', 'save_session', array['jsonb', 'jsonb']::text[], 'anon', array[]::text[], 'anon cannot call save_session');
select function_privs_are('public', 'exercise_progress', array['timestamp with time zone']::text[], 'anon', array[]::text[], 'anon cannot call exercise_progress');
select function_privs_are('public', 'save_check_in', array['date', 'jsonb', 'jsonb', 'jsonb']::text[], 'anon', array[]::text[], 'anon cannot call save_check_in');
select function_privs_are('public', 'active_days', array[]::text[], 'anon', array[]::text[], 'anon cannot call active_days');
select function_privs_are('public', 'all_weights', array[]::text[], 'anon', array[]::text[], 'anon cannot call all_weights');
select function_privs_are('public', 'foods_eaten', array['date', 'date']::text[], 'anon', array[]::text[], 'anon cannot call foods_eaten');
select function_privs_are('public', 'save_suggestion_run', array['date', 'jsonb', 'jsonb', 'date']::text[], 'anon', array[]::text[], 'anon cannot call save_suggestion_run');
select function_privs_are('public', 'apply_proposal', array['uuid', 'date', 'jsonb']::text[], 'anon', array[]::text[], 'anon cannot call apply_proposal');
select function_privs_are('public', 'undo_proposal', array['uuid', 'date']::text[], 'anon', array[]::text[], 'anon cannot call undo_proposal');

-- And in practice: a signed-out request is refused outright (42501 = permission denied).
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon is refused on profiles');
select throws_ok('select * from public.weight_entries', '42501', null, 'anon is refused on weight_entries');
select throws_ok('select * from public.daily_targets', '42501', null, 'anon is refused on daily_targets');
select throws_ok('select * from public.gym_preferences', '42501', null, 'anon is refused on gym_preferences');

-- Phase 6: feedback is sent and read, never changed.
select ok((select relrowsecurity from pg_class where oid = 'public.feedback'::regclass), 'RLS is on for feedback');
select table_privs_are('public', 'feedback', 'authenticated', array['INSERT', 'SELECT'], 'authenticated: insert, select on feedback');
select table_privs_are('public', 'feedback', 'anon', array[]::text[], 'anon: no access to feedback');
select table_privs_are('public', 'feedback', 'service_role', array[]::text[], 'service_role: no access to feedback');

select * from finish();
rollback;
