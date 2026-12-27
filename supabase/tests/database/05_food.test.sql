-- Phase 1: who can reach which foods and entries (NFR-1.6, T-7), search (T-1, T-2, T-3),
-- recent foods (T-11), save_food (P1-D-4) and the rules the tables enforce.
begin;
create extension if not exists pgtap with schema extensions;
select plan(47);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

-- Setup as the table owner. The names are made up, so real seed foods never clash with them.
insert into public.foods (id, owner_id, name, aliases, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values
  ('10000000-0000-0000-0000-000000000001', null, 'Zzchicken biryani', '{}', 160, 8, 20, 5, 'test'),
  ('10000000-0000-0000-0000-000000000002', null, 'Zzflatbread', '{"zzroti", "zzphulka"}', 300, 10, 55, 4, 'test'),
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Zzsecret shake', '{}', 100, 20, 5, 1, 'user'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Zzbilal biryani', '{}', 150, 8, 20, 5, 'user');
insert into public.foods (id, name, kcal_100g, protein_100g, carbs_100g, fat_100g, source, is_hidden) values
  ('10000000-0000-0000-0000-000000000003', 'Zzhidden biryani', 160, 8, 20, 5, 'test', true);
insert into public.food_servings (id, food_id, name, grams, is_default) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '1 plate', 300, true),
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', '1 glass', 250, true);
insert into public.log_entries (id, user_id, food_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g) values
  ('30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', '2026-12-28', 'lunch', 100, 'Zzsecret shake', 100, 20, 5, 1, 100, 20, 5, 1);
insert into public.favourite_foods (user_id, food_id) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001');

-- ---- As B ------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

-- B cannot reach A's rows.
select is_empty($$ select 1 from public.foods where id = '10000000-0000-0000-0000-00000000000a' $$, 'T-7: B cannot read A''s custom food');
select is_empty($$ select 1 from public.food_servings where id = '20000000-0000-0000-0000-00000000000a' $$, 'B cannot read its servings');
select is_empty($$ select 1 from public.log_entries $$, 'B cannot read A''s entries');
select is_empty($$ select 1 from public.favourite_foods $$, 'B cannot read A''s favourites');
select is_empty($$ update public.foods set name = 'Hacked' where id = '10000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot change A''s food');
select is_empty($$ delete from public.foods where id = '10000000-0000-0000-0000-00000000000a' returning 1 $$, 'B cannot delete A''s food');
select is_empty($$ update public.log_entries set kcal = 1 returning 1 $$, 'B cannot change A''s entries');
select is_empty($$ delete from public.log_entries returning 1 $$, 'B cannot delete A''s entries');
select is_empty($$ delete from public.favourite_foods returning 1 $$, 'B cannot remove A''s favourites');
select is_empty($$ select 1 from public.search_foods('zzsecret', 20) $$, 'T-7: B cannot find A''s food');

-- B cannot create rows for A, or use A's food.
select throws_ok($$ insert into public.foods (owner_id, name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values ('00000000-0000-0000-0000-00000000000a', 'x', 1, 1, 1, 1, 'user') $$, '42501', null, 'B cannot add a food for A');
select throws_ok($$ insert into public.food_servings (food_id, name, grams) values ('10000000-0000-0000-0000-00000000000a', 'x', 1) $$, '42501', null, 'B cannot add a serving to A''s food');
select throws_ok($$ insert into public.log_entries (id, user_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', '2026-12-28', 'lunch', 100, 'x', 1, 1, 1, 1, 1, 1, 1, 1) $$, '42501', null, 'B cannot add an entry for A');
select throws_ok($$ insert into public.log_entries (id, user_id, food_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000a', '2026-12-28', 'lunch', 100, 'x', 1, 1, 1, 1, 1, 1, 1, 1) $$, '42501', null, 'B cannot log A''s food');
select throws_ok($$ insert into public.favourite_foods (user_id, food_id) values ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000a') $$, '42501', null, 'B cannot favourite A''s food');

-- System foods: everyone reads them, only admins change them (FR-1.6).
select isnt_empty($$ select 1 from public.foods where id = '10000000-0000-0000-0000-000000000001' $$, 'B can read a system food');
select isnt_empty($$ select 1 from public.food_servings where id = '20000000-0000-0000-0000-000000000001' $$, 'B can read its servings');
select is_empty($$ update public.foods set kcal_100g = 1 where owner_id is null returning 1 $$, 'B cannot change a system food');
select throws_ok($$ insert into public.foods (name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values ('x', 1, 1, 1, 1, 'test') $$, '42501', null, 'B cannot add a system food');
select is_empty($$ update public.food_servings set grams = 1 where food_id = '10000000-0000-0000-0000-000000000001' returning 1 $$, 'B cannot change a system food''s servings');

-- Search.
select results_eq($$ select food_id from public.search_foods('zzbilal biryani', 1) $$, $$ values ('10000000-0000-0000-0000-00000000000b'::uuid) $$, 'FR-1.9: the user''s own food comes first');
select ok('10000000-0000-0000-0000-000000000001' in (select food_id from public.search_foods('ZZCHICKEN', 20)), 'search ignores case');
select ok('10000000-0000-0000-0000-000000000001' in (select food_id from public.search_foods('zzchiken', 20)), 'T-2: search tolerates a spelling mistake');
select ok('10000000-0000-0000-0000-000000000002' in (select food_id from public.search_foods('zzroti', 20)), 'FR-1.5: search uses other names');
select ok('10000000-0000-0000-0000-000000000002' in (select food_id from public.search_foods('zz', 1000)), 'FR-1.7: two letters are enough');
select ok('10000000-0000-0000-0000-000000000003' not in (select food_id from public.search_foods('zzhidden biryani', 1000)), 'FR-1.6: hidden foods are not found');
select is_empty($$ select 1 from public.search_foods('xyzfood', 20) $$, 'T-3: nonsense finds nothing');
select is_empty($$ select 1 from public.search_foods('100%_', 20) $$, 'signs like % and _ are plain text');

-- save_food.
create temporary table made as
  select public.save_food(null, false,
    '{"name": "Zzkarahi", "aliases": ["zzk"], "kcal_100g": 180, "protein_100g": 15, "carbs_100g": 4, "fat_100g": 12, "source": "user", "is_estimate": false, "is_hidden": false}',
    '[{"name": "1 bowl", "grams": 200, "is_default": true}, {"name": "1 plate", "grams": 300, "is_default": false}]') as id;
select results_eq($$ select f.owner_id, count(*)::int from public.foods f join public.food_servings s on s.food_id = f.id where f.id = (select id from made) group by f.owner_id $$, $$ values ('00000000-0000-0000-0000-00000000000b'::uuid, 2) $$, 'save_food creates the user''s own food with its servings');

select is(
  (select public.save_food((select id from made), false,
    '{"name": "Zzkarahi 2", "aliases": [], "kcal_100g": 190, "protein_100g": 15, "carbs_100g": 4, "fat_100g": 12, "source": "user", "is_estimate": false, "is_hidden": false}',
    jsonb_build_array(
      jsonb_build_object('id', (select id from public.food_servings where food_id = (select id from made) and name = '1 plate'), 'name', '1 big plate', 'grams', 350, 'is_default', true),
      '{"name": "1 cup", "grams": 150, "is_default": false}'::jsonb))),
  (select id from made), 'save_food changes a food');
select results_eq($$ select name, is_default from public.food_servings where food_id = (select id from made) order by name $$, $$ values ('1 big plate', true), ('1 cup', false) $$, 'servings are changed, added and removed together');
select throws_ok($$ select public.save_food(null, false, '{"name": "Zznone", "aliases": [], "kcal_100g": 1, "protein_100g": 1, "carbs_100g": 1, "fat_100g": 1, "source": "user", "is_estimate": false, "is_hidden": false}', '[]') $$, '23514', null, 'a food needs a serving');
select is_empty($$ select 1 from public.foods where name = 'Zznone' $$, 'and nothing is saved without one');
select is(public.save_food('10000000-0000-0000-0000-00000000000a', false, '{"name": "x", "aliases": [], "kcal_100g": 1, "protein_100g": 1, "carbs_100g": 1, "fat_100g": 1, "source": "user", "is_estimate": false, "is_hidden": false}', '[{"name": "x", "grams": 1, "is_default": true}]'), null, 'save_food cannot change A''s food');
select throws_ok($$ select public.save_food(null, true, '{"name": "x", "aliases": [], "kcal_100g": 1, "protein_100g": 1, "carbs_100g": 1, "fat_100g": 1, "source": "x", "is_estimate": false, "is_hidden": false}', '[{"name": "x", "grams": 1, "is_default": true}]') $$, '42501', null, 'save_food cannot add a system food for a normal user');

-- Recent foods: one row per food, newest first, deleted entries left out (T-11).
insert into public.log_entries (id, user_id, food_id, log_date, meal, grams, food_name, kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g, created_at, deleted_at) values
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', '2026-12-28', 'lunch', 100, 'x', 1, 1, 1, 1, 1, 1, 1, 1, now() - interval '3 hours', null),
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000002', '2026-12-28', 'lunch', 80, 'x', 1, 1, 1, 1, 1, 1, 1, 1, now() - interval '2 hours', null),
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', '2026-12-28', 'dinner', 250, 'x', 1, 1, 1, 1, 1, 1, 1, 1, now() - interval '1 hour', null),
  (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', '2026-12-28', 'dinner', 10, 'x', 1, 1, 1, 1, 1, 1, 1, 1, now(), now());
select results_eq($$ select food_id, grams from public.recent_foods(20) $$, $$ values ('10000000-0000-0000-0000-000000000001'::uuid, 250::numeric), ('10000000-0000-0000-0000-000000000002'::uuid, 80::numeric) $$, 'T-11: recent foods with their last amount');

-- Deleting a custom food keeps the entries that used it (FR-1.18).
select lives_ok($$ delete from public.foods where id = '10000000-0000-0000-0000-00000000000b' $$, 'B can delete their own food');
select results_eq($$ select count(*)::int from public.log_entries where food_id is null $$, $$ values (1) $$, 'the entry stays, without the food');

-- Rules the tables enforce (section 4).
select throws_ok($$ insert into public.foods (owner_id, name, kcal_100g, protein_100g, carbs_100g, fat_100g, source) values ('00000000-0000-0000-0000-00000000000b', 'x', 901, 1, 1, 1, 'user') $$, '23514', null, 'more than 900 kcal per 100 g is refused');
select throws_ok($$ insert into public.food_servings (food_id, name, grams) values ((select id from made), 'x', 0) $$, '23514', null, 'a serving weighs more than 0 g');
select throws_ok($$ insert into public.food_servings (food_id, name, grams, is_default) values ((select id from made), 'x', 5, true) $$, '23505', null, 'a food has one default serving');
select throws_ok($$ update public.log_entries set grams = 5001 $$, '23514', null, 'an entry weighs at most 5,000 g');
select throws_ok($$ update public.log_entries set serving_name = '1 cup', quantity = 20.25 $$, '23514', null, 'the quantity is at most 20');
select throws_ok($$ update public.log_entries set quantity = 1 $$, '23514', null, 'a quantity needs a serving');

-- ---- As an admin -----------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated", "app_metadata": {"role": "admin"}}';
select isnt_empty($$ update public.foods set is_hidden = true where id = '10000000-0000-0000-0000-000000000001' returning 1 $$, 'FR-1.6: an admin can hide a system food');
select is_empty($$ update public.foods set name = 'x' where id = '10000000-0000-0000-0000-00000000000a' returning 1 $$, 'an admin still cannot reach A''s food');

-- Claiming the role in user_metadata, which users can edit, does nothing.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated", "user_metadata": {"role": "admin"}}';
select is(public.is_admin(), false, 'user_metadata cannot make someone an admin');

select * from finish();
rollback;
