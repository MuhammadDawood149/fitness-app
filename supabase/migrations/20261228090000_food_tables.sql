-- Phase 1, migration 1 of 3: foods, servings, log entries and favourites (Phase 1 SRS section 4).

-- Fuzzy search (FR-1.8). Supabase keeps extensions in their own schema.
create extension if not exists pg_trgm with schema extensions;

create type public.meal_type as enum ('breakfast', 'lunch', 'dinner', 'snacks');

-- ---------------------------------------------------------------------------------------
-- foods: nutrients per 100 g (FR-1.2). owner_id empty = a system food, visible to everyone;
-- otherwise a custom food, visible only to its owner (FR-1.19).
-- ---------------------------------------------------------------------------------------
create table public.foods (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null
    constraint foods_name_length check (char_length(name) between 1 and 100),
  aliases text[] not null default '{}', -- other names for search (FR-1.5)
  kcal_100g numeric(7, 3) not null
    constraint foods_kcal_range check (kcal_100g between 0 and 900), -- pure fat is about 884
  protein_100g numeric(7, 3) not null
    constraint foods_protein_range check (protein_100g between 0 and 100),
  carbs_100g numeric(7, 3) not null
    constraint foods_carbs_range check (carbs_100g between 0 and 100),
  fat_100g numeric(7, 3) not null
    constraint foods_fat_range check (fat_100g between 0 and 100),
  fibre_100g numeric(7, 3)
    constraint foods_fibre_range check (fibre_100g between 0 and 100),
  sugar_100g numeric(7, 3)
    constraint foods_sugar_range check (sugar_100g between 0 and 100),
  sodium_mg_100g numeric(9, 3)
    constraint foods_sodium_range check (sodium_mg_100g between 0 and 100000),
  source text not null
    constraint foods_source_length check (char_length(source) between 1 and 200), -- FR-1.4
  is_estimate boolean not null default false,
  is_hidden boolean not null default false, -- hidden from search; past entries keep working
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.foods is 'System foods (owner_id is null) and custom foods. Nutrients are per 100 g.';

-- Search looks at system foods and the user's own foods only (P1-D-3).
create index foods_owner_id on public.foods (owner_id);

create trigger foods_set_updated_at
  before update on public.foods
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------
-- food_servings: named portions with their weight (FR-1.3).
-- ---------------------------------------------------------------------------------------
create table public.food_servings (
  id uuid primary key default gen_random_uuid(),
  food_id uuid not null references public.foods (id) on delete cascade,
  name text not null
    constraint food_servings_name_length check (char_length(name) between 1 and 60),
  grams numeric(7, 2) not null
    constraint food_servings_grams_range check (grams > 0 and grams <= 5000),
  is_default boolean not null default false
);

comment on table public.food_servings is 'Named portions of a food, such as "1 medium roti" = 40 g. One default per food.';

create index food_servings_food_id on public.food_servings (food_id);
-- At most one default per food. save_food makes sure there is at least one.
create unique index food_servings_one_default on public.food_servings (food_id) where is_default;

-- ---------------------------------------------------------------------------------------
-- log_entries: one food eaten, in one meal, on one date. The name, the serving's name and the
-- nutrients are copies, so later changes to the food never change past days (FR-1.14, P1-D-1).
-- ---------------------------------------------------------------------------------------
create table public.log_entries (
  id uuid primary key, -- made on the phone, so sending it twice saves it once (P1-D-12)
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid references public.foods (id) on delete set null, -- empty after the food is deleted
  log_date date not null, -- the phone's local date
  meal public.meal_type not null,
  serving_id uuid references public.food_servings (id) on delete set null,
  serving_name text
    constraint log_entries_serving_name_length check (char_length(serving_name) between 1 and 60),
  quantity numeric(4, 2)
    constraint log_entries_quantity_range check (quantity between 0.25 and 20),
  grams numeric(7, 2) not null
    constraint log_entries_grams_range check (grams > 0 and grams <= 5000),
  food_name text not null
    constraint log_entries_food_name_length check (char_length(food_name) between 1 and 100),
  -- The food's values per 100 g when it was logged (P1-D-1) ...
  kcal_100g numeric(7, 3) not null
    constraint log_entries_kcal_100g_range check (kcal_100g between 0 and 900),
  protein_100g numeric(7, 3) not null
    constraint log_entries_protein_100g_range check (protein_100g between 0 and 100),
  carbs_100g numeric(7, 3) not null
    constraint log_entries_carbs_100g_range check (carbs_100g between 0 and 100),
  fat_100g numeric(7, 3) not null
    constraint log_entries_fat_100g_range check (fat_100g between 0 and 100),
  -- ... and the rounded amounts for this entry (P1-D-8).
  kcal integer not null
    constraint log_entries_kcal_not_negative check (kcal >= 0),
  protein_g numeric(6, 1) not null
    constraint log_entries_protein_not_negative check (protein_g >= 0),
  carbs_g numeric(6, 1) not null
    constraint log_entries_carbs_not_negative check (carbs_g >= 0),
  fat_g numeric(6, 1) not null
    constraint log_entries_fat_not_negative check (fat_g >= 0),
  deleted_at timestamptz, -- set = deleted, can still be undone (P1-D-2)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- A serving always comes with a quantity; grams typed directly have neither (P1-D-5).
  constraint log_entries_serving_with_quantity check ((serving_name is null) = (quantity is null))
);

comment on table public.log_entries is 'What a user ate. Names and nutrients are copied from the food when it is logged.';

create index log_entries_user_date on public.log_entries (user_id, log_date);
create index log_entries_user_created on public.log_entries (user_id, created_at desc); -- recent foods

create trigger log_entries_set_updated_at
  before update on public.log_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------
-- favourite_foods (FR-1.21)
-- ---------------------------------------------------------------------------------------
create table public.favourite_foods (
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id uuid not null references public.foods (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

comment on table public.favourite_foods is 'The foods a user marked as favourites.';

create index favourite_foods_food_id on public.favourite_foods (food_id);
