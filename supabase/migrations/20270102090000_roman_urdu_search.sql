-- Phase 7: food search understands the many ways to write Roman Urdu (FR-7.10, P7-D-1).

-- Writes a text in one simple way: "chaawal" and "chaval" both become "chawal". The app has the
-- same rules in packages/shared/src/spelling.ts; keep the two in step.
create function public.fold_spelling(p_text text)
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
          lower(trim(p_text)),
          'aa', 'a'), 'ee', 'i'), 'oo', 'u'), 'v', 'w'), 'q', 'k'), 'ck', 'k'), 'ph', 'f'),
        '([bdgkt])h', '\1', 'g'),
      '[ae][iy]', 'e', 'g'),
    '([a-z])\1+', '\1', 'g');
$$;
revoke execute on function public.fold_spelling(text) from public, anon;
grant execute on function public.fold_spelling(text) to authenticated, service_role;

-- As before, but names and the typed text are compared in the simple spelling, and a name that is
-- exactly the typed word comes first: "chawal" is rice before it is a dish with rice. How alike
-- a word is, is also measured as it is really written: a typing mistake may be closer to that.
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
      array(
        select public.fold_spelling(n.name)
        from unnest(array_prepend(f.name, f.aliases)) with ordinality n (name, place)
        order by n.place
      ) as names
  ) t
  cross join lateral (
    select
      position(t.term in array_to_string(t.names, ' ')) > 0 as contains_term,
      greatest(
        extensions.word_similarity(t.term, array_to_string(t.names, ' ')),
        case when position(t.term in array_to_string(t.names, ' ')) = 0 then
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
    t.term = any (t.names) desc,
    starts_with(t.names[1], t.term) desc,
    m.contains_term desc,
    m.similarity desc,
    f.name,
    f.id
  limit p_limit;
$$;
