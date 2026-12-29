-- Phase 2, migration 1 of 3: exercises, templates, plans and workouts (Phase 2 SRS section 4).

create type public.muscle as enum (
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
  'core', 'quads', 'hamstrings', 'glutes', 'calves'
);
create type public.joint as enum ('knee', 'lower_back', 'shoulder', 'elbow', 'wrist');
create type public.exercise_type as enum ('weight_reps', 'bodyweight_reps', 'timed');
create type public.load_type as enum ('barbell', 'machine', 'dumbbell', 'bodyweight'); -- P2-D-5
create type public.template_level as enum ('beginner', 'intermediate'); -- P2-D-9
create type public.split as enum ( -- P2-D-12
  'full_body', 'upper_lower', 'upper_lower_ppl', 'push_pull_legs'
);

-- ---------------------------------------------------------------------------------------
-- exercises (FR-2.1, FR-2.3). owner_id empty = a system exercise, visible to everyone;
-- otherwise a custom exercise, visible only to its owner.
-- ---------------------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null
    constraint exercises_name_length check (char_length(name) between 1 and 100),
  primary_muscle public.muscle not null,
  secondary_muscles public.muscle[] not null default '{}',
  equipment_levels public.equipment[] not null
    constraint exercises_equipment_not_empty check (cardinality(equipment_levels) > 0),
  type public.exercise_type not null,
  load_type public.load_type not null,
  how_to text[] not null default '{}'
    constraint exercises_how_to_length check (cardinality(how_to) <= 5),
  joint_tags public.joint[] not null default '{}', -- for Phase 5
  is_hidden boolean not null default false, -- not offered any more; past workouts keep it
  created_at timestamptz not null default now()
);

comment on table public.exercises is 'System exercises (owner_id is null) and custom exercises.';

create index exercises_owner_id on public.exercises (owner_id);

-- ---------------------------------------------------------------------------------------
-- Templates: ready-made weekly plans (FR-2.4). Only migrations change them (P2-D-17).
-- For timed exercises rep_min and rep_max are seconds, here and in plans (P2-D-13).
-- ---------------------------------------------------------------------------------------
create table public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null
    constraint workout_templates_name_length check (char_length(name) between 1 and 60),
  description text not null
    constraint workout_templates_description_length check (char_length(description) between 1 and 300),
  split public.split not null,
  days_per_week smallint not null
    constraint workout_templates_days_range check (days_per_week between 2 and 6),
  equipment public.equipment not null,
  level public.template_level not null,
  constraint workout_templates_one_each unique (split, days_per_week, equipment, level)
);

comment on table public.workout_templates is 'Ready-made weekly plans. Users get a copy (plans).';

create table public.template_days (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workout_templates (id) on delete cascade,
  position smallint not null
    constraint template_days_position_range check (position between 1 and 7),
  name text not null
    constraint template_days_name_length check (char_length(name) between 1 and 60),
  constraint template_days_one_position unique (template_id, position)
);

comment on table public.template_days is 'The training days of a template, in order.';

create table public.template_exercises (
  id uuid primary key default gen_random_uuid(),
  template_day_id uuid not null references public.template_days (id) on delete cascade,
  position smallint not null
    constraint template_exercises_position_range check (position between 1 and 30),
  exercise_id uuid not null references public.exercises (id) deferrable initially deferred,
  sets smallint not null
    constraint template_exercises_sets_range check (sets between 1 and 10),
  rep_min smallint not null,
  rep_max smallint not null,
  rest_seconds smallint not null default 90
    constraint template_exercises_rest_range check (rest_seconds between 0 and 600),
  constraint template_exercises_rep_range check (1 <= rep_min and rep_min <= rep_max and rep_max <= 3600),
  constraint template_exercises_one_position unique (template_day_id, position)
);

comment on table public.template_exercises is 'The exercises of a template day, with sets and rep range.';

create index template_exercises_exercise_id on public.template_exercises (exercise_id);

-- ---------------------------------------------------------------------------------------
-- plans: the user's own copy of a template (FR-2.7). Later template changes don't touch it.
-- ---------------------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_template_id uuid references public.workout_templates (id) on delete set null,
  name text not null
    constraint plans_name_length check (char_length(name) between 1 and 60),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint plans_archived_or_active check (is_active = (archived_at is null))
);

comment on table public.plans is 'Workout plans of users. At most one is active; older ones are archived.';

create index plans_user_id on public.plans (user_id);
create index plans_source_template_id on public.plans (source_template_id);
create unique index plans_one_active on public.plans (user_id) where is_active; -- FR-2.9

create table public.plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  position smallint not null
    constraint plan_days_position_range check (position between 1 and 7),
  name text not null
    constraint plan_days_name_length check (char_length(name) between 1 and 60),
  weekday smallint -- 1 = Monday ... 7 = Sunday; empty = no fixed day
    constraint plan_days_weekday_range check (weekday between 1 and 7),
  -- Checked at the end, so two days can swap places or weekdays.
  constraint plan_days_one_position unique (plan_id, position) deferrable initially deferred,
  constraint plan_days_one_weekday unique (plan_id, weekday) deferrable initially deferred
);

comment on table public.plan_days is 'The workout days of a plan, with their weekday (FR-2.10).';

create table public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null references public.plan_days (id) on delete cascade,
  position smallint not null
    constraint plan_exercises_position_range check (position between 1 and 30),
  -- Checked at the end: deleting an account removes the exercise and this row together (P2-D-18).
  exercise_id uuid not null references public.exercises (id) deferrable initially deferred,
  sets smallint not null
    constraint plan_exercises_sets_range check (sets between 1 and 10),
  rep_min smallint not null,
  rep_max smallint not null,
  rest_seconds smallint not null default 90
    constraint plan_exercises_rest_range check (rest_seconds between 0 and 600),
  constraint plan_exercises_rep_range check (1 <= rep_min and rep_min <= rep_max and rep_max <= 3600),
  constraint plan_exercises_one_position unique (plan_day_id, position)
);

comment on table public.plan_exercises is 'The exercises of a plan day, with sets and rep range.';

create index plan_exercises_exercise_id on public.plan_exercises (exercise_id);

-- ---------------------------------------------------------------------------------------
-- workout_sessions: one workout. session_sets: one row per confirmed set.
-- Both ids are made on the phone, so sending them twice saves them once (P2-D-1).
-- ---------------------------------------------------------------------------------------
create table public.workout_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_day_id uuid references public.plan_days (id) on delete set null,
  name text not null -- a copy of the day's name (P2-D-14)
    constraint workout_sessions_name_length check (char_length(name) between 1 and 60),
  session_date date not null, -- the phone's local date
  started_at timestamptz not null,
  finished_at timestamptz,
  note text
    constraint workout_sessions_note_length check (char_length(note) between 1 and 500),
  feel smallint
    constraint workout_sessions_feel_range check (feel between 1 and 5),
  created_at timestamptz not null default now(),
  constraint workout_sessions_ends_after_start check (finished_at >= started_at)
);

comment on table public.workout_sessions is 'Logged workouts. finished_at is empty while one is going on.';

create index workout_sessions_user_date on public.workout_sessions (user_id, session_date desc);
create index workout_sessions_plan_day_id on public.workout_sessions (plan_day_id);

create table public.session_sets (
  id uuid primary key,
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) deferrable initially deferred,
  set_number smallint not null
    constraint session_sets_number_range check (set_number between 1 and 30), -- P2-D-16
  weight_kg numeric(6, 3) -- 3 decimals, so weights typed in lb come back the same (P2-D-7)
    constraint session_sets_weight_range check (weight_kg between 0 and 500),
  reps smallint
    constraint session_sets_reps_range check (reps between 0 and 100),
  seconds smallint
    constraint session_sets_seconds_range check (seconds between 0 and 3600),
  completed_at timestamptz not null,
  -- Either reps (with or without weight) or seconds.
  constraint session_sets_reps_or_seconds check ((reps is null) <> (seconds is null)),
  constraint session_sets_no_weight_for_seconds check (seconds is null or weight_kg is null)
);

comment on table public.session_sets is 'Every confirmed set. Weight is in kg.';

create index session_sets_session_id on public.session_sets (session_id);
create index session_sets_exercise_id on public.session_sets (exercise_id);
