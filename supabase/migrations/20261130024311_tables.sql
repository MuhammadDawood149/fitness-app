-- Phase 0, migration 2 of 3: the 4 tables and the rules the database enforces (SRS section 5).
--
-- Every table links to auth.users with ON DELETE CASCADE, so deleting a user removes every
-- row they own (FR-0.24, T-13). Values are always stored in metric (FR-0.10).

-- ---------------------------------------------------------------------------------------
-- profiles: one row per user. Created at onboarding Step 1, after the age check passes (D-2).
-- The answers from later steps stay empty until the user reaches them (FR-0.7).
-- ---------------------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,

  -- Step 1
  display_name text not null
    constraint profiles_display_name_length check (char_length(display_name) between 1 and 50), -- D-27
  sex public.sex not null,
  date_of_birth date not null
    -- At least 16 years old, with one day of slack: the database's "today" is UTC, the phone's
    -- may be a day ahead. The backend does the exact check with the phone's date (D-26).
    constraint profiles_at_least_16 check (date_of_birth <= (current_date + 1) - interval '16 years'),

  -- Step 2 (current weight lives in weight_entries)
  unit_system public.unit_system,
  height_cm numeric(4, 1)
    constraint profiles_height_range check (height_cm between 120 and 230),

  -- Step 3
  activity_level public.activity_level,

  -- Step 4
  goal public.goal,
  pace public.pace,
  target_weight_kg numeric(4, 1)
    constraint profiles_target_weight_range check (target_weight_kg between 30 and 300),

  -- Onboarding progress and consent
  onboarding_step smallint not null default 1
    constraint profiles_onboarding_step_range check (onboarding_step between 1 and 7),
  onboarding_completed_at timestamptz,
  terms_accepted_at timestamptz not null, -- copied from the auth user's metadata (D-2)
  disclaimer_accepted_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Pace only makes sense for lose and gain (FR-0.12).
  -- Written with CASE so every branch is a definite true/false: with `goal in (...)`, an empty
  -- goal gives NULL ("unknown"), and a CHECK lets NULL through.
  constraint profiles_pace_matches_goal check (
    case
      when goal is null then pace is null
      when goal = 'maintain' then pace is null
      else pace is not null
    end
  ),

  -- Onboarding can only be marked finished once every answer and the notice are in (FR-0.7, FR-0.14).
  constraint profiles_complete_before_finished check (
    onboarding_completed_at is null
    or (
      unit_system is not null
      and height_cm is not null
      and activity_level is not null
      and goal is not null
      and disclaimer_accepted_at is not null
    )
  )
);

comment on table public.profiles is 'One row per user: the onboarding answers. Age is calculated from date_of_birth, never stored.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------
-- weight_entries: one weight per user per day, latest wins (FR-0.23, D-11).
-- Current weight = the row with the newest entry_date.
-- ---------------------------------------------------------------------------------------
create table public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null, -- the phone's local date (D-12)
  weight_kg numeric(4, 1) not null
    constraint weight_entries_weight_range check (weight_kg between 30 and 300),
  created_at timestamptz not null default now(),

  constraint weight_entries_one_per_day unique (user_id, entry_date)
);

comment on table public.weight_entries is 'Dated weight entries, one per day (latest wins). Current weight = newest entry_date.';

-- ---------------------------------------------------------------------------------------
-- daily_targets: a new row on every change, so Phase 1 can show past days against the
-- target that applied then. One row per day; a second change that day replaces it (D-12).
-- ---------------------------------------------------------------------------------------
create table public.daily_targets (
  user_id uuid not null references auth.users (id) on delete cascade,
  valid_from date not null, -- the phone's local date (D-12)
  -- Every target, calculated or typed in, is 1,200-5,000 kcal (D-9, D-32). Checked here too, so a
  -- user writing directly to their own rows (D-29) still cannot set a dangerously low target.
  kcal integer not null
    constraint daily_targets_kcal_range check (kcal between 1200 and 5000),
  protein_g integer not null
    constraint daily_targets_protein_not_negative check (protein_g >= 0),
  carbs_g integer not null
    constraint daily_targets_carbs_not_negative check (carbs_g >= 0),
  fat_g integer not null
    constraint daily_targets_fat_not_negative check (fat_g >= 0),
  is_custom boolean not null default false,
  formula_version smallint not null
    constraint daily_targets_formula_version_positive check (formula_version >= 1),

  primary key (user_id, valid_from)
);

comment on table public.daily_targets is 'Daily calorie and macro targets. A new row on every change; valid_from is the first day it applies.';

-- ---------------------------------------------------------------------------------------
-- gym_preferences: the training answers, read by Phase 2 (FR-0.18 to FR-0.21).
-- ---------------------------------------------------------------------------------------
create table public.gym_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  trains boolean not null,
  days_per_week smallint
    constraint gym_preferences_days_range check (days_per_week between 2 and 6),
  experience public.experience,
  equipment public.equipment,
  plan_choice public.plan_choice,
  limits_note text
    constraint gym_preferences_limits_note_length check (char_length(limits_note) <= 500), -- D-27

  -- "Not yet" means no gym details at all. With trains = true they may still be empty during
  -- onboarding; the backend checks they are filled in at /onboarding/complete (D-28).
  constraint gym_preferences_empty_when_not_training check (
    trains
    or (
      days_per_week is null
      and experience is null
      and equipment is null
      and plan_choice is null
      and limits_note is null
    )
  )
);

comment on table public.gym_preferences is 'Training answers from onboarding. plan_choice (template or suggest) is read by Phase 2.';
