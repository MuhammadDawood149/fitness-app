-- Phase 0, migration 1 of 3: enum types and a helper trigger function.
--
-- The enum values match packages/shared/src/enums.ts exactly (SRS section 5), so the app,
-- the backend and the database all use the same names.

create type public.sex as enum ('male', 'female', 'prefer_not_to_say');
create type public.unit_system as enum ('metric', 'imperial');
create type public.activity_level as enum (
  'sedentary', 'light', 'moderate', 'very_active', 'extra_active'
);
create type public.goal as enum ('lose', 'maintain', 'gain');
create type public.pace as enum ('slow', 'steady');
create type public.experience as enum ('beginner', 'intermediate', 'advanced');
create type public.equipment as enum ('full_gym', 'home_dumbbells', 'bodyweight');
create type public.plan_choice as enum ('template', 'suggest');

-- Keeps profiles.updated_at current on every change.
-- `set search_path = ''` stops anyone hijacking it with a look-alike object in another schema.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- It only runs as a trigger, so nobody needs to be able to call it directly.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
