-- Phase 1, migration 3 of 3: search, recent foods, and saving a food with its servings.
-- All three run as the signed-in user (security invoker), so RLS decides which rows they reach.

-- The ids of matching foods, best first (FR-1.7 to FR-1.9). A food matches when its name or another
-- name contains the text, or is spelled almost like it: "bryani" finds "biryani" (T-2).
create function public.search_foods(p_query text, p_limit integer)
returns table (food_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.id
  from public.foods f
  cross join lateral (
    select
      lower(trim(p_query)) as term,
      lower(f.name || ' ' || array_to_string(f.aliases, ' ')) as names
  ) t
  cross join lateral (
    select
      position(t.term in t.names) > 0 as contains_term,
      extensions.word_similarity(t.term, t.names) as similarity
  ) m
  where not f.is_hidden
    and (f.owner_id is null or f.owner_id = (select auth.uid()))
    and (m.contains_term or m.similarity >= 0.4)
  order by
    f.owner_id is not null desc, -- the user's own foods first
    starts_with(lower(f.name), t.term) desc,
    m.contains_term desc,
    m.similarity desc,
    f.name,
    f.id
  limit p_limit;
$$;

-- The latest entry of each food the user logged, newest first (FR-1.20).
-- Only the last 90 days, so it stays fast however long someone has used the app.
create function public.recent_foods(p_limit integer)
returns table (food_id uuid, serving_id uuid, quantity numeric, grams numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.food_id, r.serving_id, r.quantity, r.grams
  from (
    select distinct on (e.food_id)
      e.food_id, e.serving_id, e.quantity, e.grams, e.created_at
    from public.log_entries e
    join public.foods f on f.id = e.food_id
    where e.user_id = (select auth.uid())
      and e.deleted_at is null
      and e.created_at > now() - interval '90 days'
      and not f.is_hidden
    order by e.food_id, e.created_at desc
  ) r
  order by r.created_at desc, r.food_id
  limit p_limit;
$$;

-- Creates a food (p_id empty) or replaces one, together with all its servings, or changes nothing
-- at all (P1-D-4). Returns the food's id, or null if there is no such food the user may change.
-- p_servings: [{ "id"?: ..., "name": ..., "grams": ..., "is_default": ... }]. A serving sent with
-- its id is changed, one without an id is added, and one left out is removed.
create function public.save_food(
  p_id uuid,
  p_is_system boolean,
  p_food jsonb,
  p_servings jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner uuid := case when p_is_system then null else auth.uid() end;
  v_id uuid;
begin
  if (select count(*) from jsonb_array_elements(p_servings) s where (s ->> 'is_default')::boolean) <> 1 then
    raise exception 'A food needs exactly one default serving' using errcode = 'check_violation';
  end if;

  if p_id is null then
    insert into public.foods (
      owner_id, name, aliases, kcal_100g, protein_100g, carbs_100g, fat_100g,
      fibre_100g, sugar_100g, sodium_mg_100g, source, is_estimate, is_hidden
    )
    values (
      v_owner,
      p_food ->> 'name',
      array(select jsonb_array_elements_text(p_food -> 'aliases')),
      (p_food ->> 'kcal_100g')::numeric,
      (p_food ->> 'protein_100g')::numeric,
      (p_food ->> 'carbs_100g')::numeric,
      (p_food ->> 'fat_100g')::numeric,
      (p_food ->> 'fibre_100g')::numeric,
      (p_food ->> 'sugar_100g')::numeric,
      (p_food ->> 'sodium_mg_100g')::numeric,
      p_food ->> 'source',
      (p_food ->> 'is_estimate')::boolean,
      (p_food ->> 'is_hidden')::boolean
    )
    returning id into v_id;
  else
    update public.foods f
    set
      name = p_food ->> 'name',
      aliases = array(select jsonb_array_elements_text(p_food -> 'aliases')),
      kcal_100g = (p_food ->> 'kcal_100g')::numeric,
      protein_100g = (p_food ->> 'protein_100g')::numeric,
      carbs_100g = (p_food ->> 'carbs_100g')::numeric,
      fat_100g = (p_food ->> 'fat_100g')::numeric,
      fibre_100g = (p_food ->> 'fibre_100g')::numeric,
      sugar_100g = (p_food ->> 'sugar_100g')::numeric,
      sodium_mg_100g = (p_food ->> 'sodium_mg_100g')::numeric,
      source = p_food ->> 'source',
      is_estimate = (p_food ->> 'is_estimate')::boolean,
      is_hidden = (p_food ->> 'is_hidden')::boolean
    where f.id = p_id and f.owner_id is not distinct from v_owner
    returning f.id into v_id;

    if v_id is null then
      return null;
    end if;
  end if;

  -- Clear the default first, so moving it to another serving never makes two at once.
  update public.food_servings set is_default = false where food_id = v_id and is_default;

  delete from public.food_servings fs
  where fs.food_id = v_id
    and not exists (
      select 1 from jsonb_array_elements(p_servings) s where (s ->> 'id')::uuid = fs.id
    );

  update public.food_servings fs
  set
    name = s ->> 'name',
    grams = (s ->> 'grams')::numeric,
    is_default = (s ->> 'is_default')::boolean
  from jsonb_array_elements(p_servings) s
  where fs.food_id = v_id and fs.id = (s ->> 'id')::uuid;

  insert into public.food_servings (food_id, name, grams, is_default)
  select v_id, s ->> 'name', (s ->> 'grams')::numeric, (s ->> 'is_default')::boolean
  from jsonb_array_elements(p_servings) s
  where not exists (
    select 1 from public.food_servings fs
    where fs.food_id = v_id and fs.id = (s ->> 'id')::uuid
  );

  return v_id;
end;
$$;

-- Functions can be called by everyone unless that is taken away. Only signed-in users need them.
revoke execute on function
  public.search_foods(text, integer),
  public.recent_foods(integer),
  public.save_food(uuid, boolean, jsonb, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function
  public.search_foods(text, integer),
  public.recent_foods(integer),
  public.save_food(uuid, boolean, jsonb, jsonb)
  to authenticated;
