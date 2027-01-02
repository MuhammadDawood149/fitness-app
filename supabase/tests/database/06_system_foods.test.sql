-- Phase 1: the food list that ships with the app (FR-1.1 to FR-1.5), searched the way a user would.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select cmp_ok((select count(*)::int from public.foods), '>=', 300, 'FR-1.1: at least 300 system foods, readable by a user');
select is_empty(
  $$ select name from public.foods f
     where (select count(*) from public.food_servings s where s.food_id = f.id and s.is_default) <> 1 $$,
  'FR-1.3: every food has exactly one default serving');
select is_empty(
  $$ select name from public.foods where source not like 'USDA%' and not is_estimate $$,
  'FR-1.4: a food without a USDA number is marked as an estimate');
select is_empty(
  $$ select lower(name) from public.foods group by lower(name) having count(*) > 1 $$,
  'no food is listed twice');
select is_empty(
  $$ select name from public.foods
     where abs(4 * protein_100g + 4 * carbs_100g + 9 * fat_100g - kcal_100g) > greatest(20, kcal_100g * 0.2) $$,
  'the calories fit the protein, carbs and fat');

-- The first results for what people type, also misspelled.
create function pg_temp.found(term text, places int, food text) returns boolean language sql as $$
  select food in (
    select f.name from public.search_foods(term, places) with ordinality r (food_id, place)
    join public.foods f on f.id = r.food_id
  );
$$;
select ok(pg_temp.found('roti', 20, 'Chapati (whole wheat)'), 'T-1: roti');
select ok(pg_temp.found('biriyani', 3, 'Chicken biryani'), 'T-2: biriyani');
select ok(pg_temp.found('bryani', 3, 'Chicken biryani'), 'T-2: bryani');
select ok(pg_temp.found('biryani', 3, 'Chicken biryani'), 'biryani');
select ok(pg_temp.found('nihari', 3, 'Beef nihari'), 'nihari');
select ok(pg_temp.found('halem', 3, 'Haleem'), 'halem (misspelled)');
select ok(pg_temp.found('karahi', 5, 'Chicken karahi'), 'karahi');
select ok(pg_temp.found('chai', 3, 'Chai with sugar'), 'chai');
select ok(pg_temp.found('lassi', 3, 'Lassi (sweet)'), 'lassi');
select ok(pg_temp.found('anda', 20, 'Boiled egg'), 'anda');
select ok(pg_temp.found('kela', 3, 'Banana'), 'kela');
select ok(pg_temp.found('samosa', 3, 'Samosa (potato)'), 'samosa');
select ok(pg_temp.found(word, 3, 'Boiled rice'), 'T7-6: ' || word) from unnest(array['chawal', 'chaawal', 'chaval', 'چاول']) word;
select is(public.fold_spelling(' Khichree '), 'kichri', 'one simple spelling');
select is(public.fold_spelling('كيلا'), 'کیلا', 'the letters of an Arabic keyboard are the same');
select is_empty(
  $$ select name from public.foods where name_ur is null or name_ur !~ '[\u0600-\u06FF]' $$,
  'FR-7.8: every system food has a name in Urdu letters');
select is_empty($$ select * from public.search_foods('xyzfood', 20) $$, 'T-3: xyzfood finds nothing');

select * from finish();
rollback;
