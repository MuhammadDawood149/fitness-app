-- Phase 3, migration 1 of 2: measurements, check-ins and water (Phase 3 SRS section 4).
-- Progress photos are not here: they never leave the phone (P3-D-4).

create type public.symptom as enum ('bloating', 'acidity', 'constipation', 'loose_stools', 'nausea');
create type public.severity as enum ('mild', 'moderate', 'strong');
create type public.body_part as enum (
  'knee', 'lower_back', 'shoulder', 'elbow', 'wrist', 'neck', 'other'
);
create type public.body_side as enum ('left', 'right', 'both');
create type public.weight_display as enum ('number', 'trend', 'hidden');

-- What Home shows of the weight (FR-3.4, P3-D-2).
alter table public.profiles
  add column weight_display public.weight_display not null default 'number';

-- ---------------------------------------------------------------------------------------
-- measurements: body circumferences in cm, one row per user per day (FR-3.5).
-- ---------------------------------------------------------------------------------------
create table public.measurements (
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null, -- the phone's local date
  waist_cm numeric(4, 1) constraint measurements_waist_range check (waist_cm between 10 and 250),
  hips_cm numeric(4, 1) constraint measurements_hips_range check (hips_cm between 10 and 250),
  chest_cm numeric(4, 1) constraint measurements_chest_range check (chest_cm between 10 and 250),
  neck_cm numeric(4, 1) constraint measurements_neck_range check (neck_cm between 10 and 250),
  arm_cm numeric(4, 1) constraint measurements_arm_range check (arm_cm between 10 and 250),
  thigh_cm numeric(4, 1) constraint measurements_thigh_range check (thigh_cm between 10 and 250),
  primary key (user_id, measured_on),
  constraint measurements_not_empty
    check (num_nonnulls(waist_cm, hips_cm, chest_cm, neck_cm, arm_cm, thigh_cm) > 0)
);

comment on table public.measurements is 'Body circumferences in cm, one row per user per day.';

-- ---------------------------------------------------------------------------------------
-- check_ins: how the user felt, once per day, with the symptoms and pains of that day.
-- ---------------------------------------------------------------------------------------
create table public.check_ins (
  user_id uuid not null references auth.users (id) on delete cascade,
  check_date date not null, -- the phone's local date
  energy smallint not null constraint check_ins_energy_range check (energy between 1 and 5),
  sleep_hours numeric(3, 1) not null
    constraint check_ins_sleep_hours_range
    check (sleep_hours between 0 and 14 and sleep_hours * 2 = trunc(sleep_hours * 2)),
  sleep_quality smallint not null
    constraint check_ins_sleep_quality_range check (sleep_quality between 1 and 5),
  mood smallint not null constraint check_ins_mood_range check (mood between 1 and 5),
  note text constraint check_ins_note_length check (char_length(note) between 1 and 500),
  primary key (user_id, check_date)
);

comment on table public.check_ins is 'The daily check-in, one per user per day.';

create table public.check_in_symptoms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_date date not null,
  symptom public.symptom not null,
  severity public.severity not null,
  constraint check_in_symptoms_check_in foreign key (user_id, check_date)
    references public.check_ins (user_id, check_date) on delete cascade,
  constraint check_in_symptoms_once unique (user_id, check_date, symptom)
);

comment on table public.check_in_symptoms is 'Digestion symptoms of a check-in.';

create table public.check_in_pain (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  check_date date not null,
  body_part public.body_part not null,
  side public.body_side, -- empty for parts without sides
  level smallint not null constraint check_in_pain_level_range check (level between 1 and 10),
  during_workout boolean not null,
  session_id uuid references public.workout_sessions (id) on delete set null,
  constraint check_in_pain_check_in foreign key (user_id, check_date)
    references public.check_ins (user_id, check_date) on delete cascade,
  constraint check_in_pain_once unique nulls not distinct (user_id, check_date, body_part, side)
);

comment on table public.check_in_pain is 'Pain of a check-in, level 1 to 10.';

create index check_in_pain_session_id on public.check_in_pain (session_id);

-- ---------------------------------------------------------------------------------------
-- water_logs: glasses of 250 ml, one row per user per day (FR-3.15).
-- ---------------------------------------------------------------------------------------
create table public.water_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null, -- the phone's local date
  glasses smallint not null constraint water_logs_glasses_range check (glasses between 0 and 30),
  goal_glasses smallint not null
    constraint water_logs_goal_range check (goal_glasses between 1 and 30),
  primary key (user_id, log_date)
);

comment on table public.water_logs is 'Glasses of water (250 ml) per day, with the goal of that day.';
