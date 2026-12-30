-- Phase 5, migration 1 of 2: patterns, proposals, change history, watched foods and settings
-- (Phase 5 SRS section 5).

create type public.proposal_type as enum (
  'swap_exercise', 'lighter_week', 'watch_food', 'adjust_calories'
);
create type public.proposal_status as enum (
  'open', 'applied', 'declined', 'expired', 'withdrawn', 'undone'
);
create type public.withdrawn_reason as enum ('changed', 'unsafe');

-- The last day of a lighter week. The plan's own sets never change (P5-D-1).
alter table public.plans add column light_until date;

-- ---------------------------------------------------------------------------------------
-- patterns: possible links found by the daily run (FR-5.2), one row per thing and sign.
-- ---------------------------------------------------------------------------------------
create table public.patterns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete cascade,
  exercise_id uuid references public.exercises (id) on delete cascade,
  symptom public.symptom,
  body_part public.body_part,
  finding jsonb not null, -- the counts the user sees (NFR-5.4)
  found_on date not null, -- the phone's local date
  dismissed_until date, -- "not related" (FR-5.3): the day it may be shown again
  constraint patterns_food_or_exercise check (
    (food_id is not null and symptom is not null and exercise_id is null and body_part is null)
    or (exercise_id is not null and body_part is not null and food_id is null and symptom is null)
  ),
  constraint patterns_one_each
    unique nulls not distinct (user_id, food_id, symptom, exercise_id, body_part)
);

comment on table public.patterns is 'Possible links between food and symptoms, or exercises and pain. Not a diagnosis.';

create index patterns_food_id on public.patterns (food_id);
create index patterns_exercise_id on public.patterns (exercise_id);

-- ---------------------------------------------------------------------------------------
-- proposals: changes the user can approve. Nothing changes before that (FR-5.6).
-- ---------------------------------------------------------------------------------------
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type public.proposal_type not null,
  change jsonb not null -- before, after and the reason; the backend checks its shape
    constraint proposals_change_matches_type check (change ->> 'type' = type::text),
  status public.proposal_status not null default 'open',
  created_on date not null,
  expires_on date not null, -- the last day it can be answered (FR-5.8)
  hidden_until date, -- "Later": the day it is shown again
  decided_on date,
  withdrawn_reason public.withdrawn_reason,
  created_at timestamptz not null default now(),
  constraint proposals_decided check ((status = 'open') = (decided_on is null)),
  constraint proposals_reason check ((status = 'withdrawn') = (withdrawn_reason is not null))
);

comment on table public.proposals is 'Suggested changes. Only apply_proposal makes them, after the user approved.';

create index proposals_user_id on public.proposals (user_id, created_at desc);

-- ---------------------------------------------------------------------------------------
-- change_history: what an approved proposal changed, for undo (FR-5.10).
-- ---------------------------------------------------------------------------------------
create table public.change_history (
  proposal_id uuid primary key references public.proposals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  before jsonb not null,
  after jsonb not null,
  applied_on date not null,
  undone_on date
);

comment on table public.change_history is 'The values before and after every applied proposal.';

create index change_history_user_id on public.change_history (user_id);

-- ---------------------------------------------------------------------------------------
-- watched_foods: a gentle note in search and logging, never a block, and a 7-day try.
-- ---------------------------------------------------------------------------------------
create table public.watched_foods (
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid not null references public.foods (id) on delete cascade,
  symptom public.symptom not null,
  started_on date not null,
  try_until date not null,
  primary key (user_id, food_id),
  constraint watched_foods_try_after_start check (try_until >= started_on)
);

comment on table public.watched_foods is 'Foods the user keeps an eye on. The result of the try is worked out when asked.';

create index watched_foods_food_id on public.watched_foods (food_id);

-- ---------------------------------------------------------------------------------------
-- suggestion_settings: no row = everything on (FR-5.17).
-- ---------------------------------------------------------------------------------------
create table public.suggestion_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default true,
  enabled_types public.proposal_type[] not null
    default '{swap_exercise, lighter_week, watch_food, adjust_calories}',
  last_run_on date -- the daily run (FR-5.1)
);

comment on table public.suggestion_settings is 'Which suggestions a user wants, and when the patterns were last looked for.';
