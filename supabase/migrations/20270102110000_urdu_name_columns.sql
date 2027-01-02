-- Phase 7: foods and exercises can have Urdu texts (FR-7.8, FR-7.9), and search finds a food by its
-- name in Urdu letters too (FR-7.10).

alter table public.foods
  add column name_ur text
    constraint foods_name_ur_length check (char_length(name_ur) between 1 and 100);
comment on column public.foods.name_ur is 'The name in Urdu script. Only system foods have one.';

alter table public.exercises add column how_to_ur text[] not null default '{}';
comment on column public.exercises.how_to_ur is 'The how-to steps in Urdu; empty: only in English.';

-- As before, and also for Urdu letters: an Arabic keyboard writes some letters with another sign,
-- and the small marks above and below the letters are mostly left out.
create or replace function public.fold_spelling(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(
      regexp_replace(
        replace(replace(replace(replace(replace(replace(replace(
          lower(trim(translate(
            p_text,
            U&'\064A\0643\0647\0629\0622\064B\064C\064D\064E\064F\0650\0651\0652',
            U&'\06CC\06A9\06C1\06C1\0627'
          ))),
          'aa', 'a'), 'ee', 'i'), 'oo', 'u'), 'v', 'w'), 'q', 'k'), 'ck', 'k'), 'ph', 'f'),
        '([bdgkt])h', '\1', 'g'),
      '[ae][iy]', 'e', 'g'),
    '([a-z])\1+', '\1', 'g');
$$;

-- As before, with the Urdu name as one more name.
create or replace function public.search_foods(p_query text, p_limit integer)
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
      public.fold_spelling(p_query) as term,
      coalesce(public.fold_spelling(f.name_ur), '') as urdu,
      array(
        select public.fold_spelling(n.name)
        from unnest(array_prepend(f.name, f.aliases)) with ordinality n (name, place)
        order by n.place
      ) as latin
  ) t
  cross join lateral (
    select
      t.latin || t.urdu as names,
      array_to_string(t.latin || t.urdu, ' ') as together
  ) n
  cross join lateral (
    select
      position(t.term in n.together) > 0 as contains_term,
      greatest(
        extensions.word_similarity(t.term, n.together),
        case when position(t.term in n.together) = 0 then
          extensions.word_similarity(
            lower(trim(p_query)),
            lower(f.name || ' ' || array_to_string(f.aliases, ' '))
          )
        end
      ) as similarity
  ) m
  where not f.is_hidden
    and (f.owner_id is null or f.owner_id = (select auth.uid()))
    and (m.contains_term or m.similarity >= 0.4)
  order by
    f.owner_id is not null desc, -- the user's own foods first
    t.term = any (n.names) desc,
    starts_with(t.latin[1], t.term) or starts_with(t.urdu, t.term) desc,
    m.contains_term desc,
    m.similarity desc,
    f.name,
    f.id
  limit p_limit;
$$;
