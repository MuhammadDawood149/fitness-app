-- Phase 6: feedback (FR-6.16) and the export. That the export has every table is in 04_cascade.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$ insert into public.feedback (user_id, message, app_version) values ('00000000-0000-0000-0000-00000000000a', 'Nice', '0.1.0') $$, 'A can send feedback');
select throws_ok($$ insert into public.feedback (user_id, message, app_version) values ('00000000-0000-0000-0000-00000000000b', 'Not me', '0.1.0') $$, '42501', null, 'but not as B');
select throws_ok($$ insert into public.feedback (user_id, message, app_version) values ('00000000-0000-0000-0000-00000000000a', repeat('x', 1001), '0.1.0') $$, '23514', null, 'and not more than 1,000 characters');
select throws_ok($$ delete from public.feedback $$, '42501', null, 'sent feedback stays');
select is(jsonb_array_length(public.export_my_data() -> 'feedback'), 1, 'T6-10: A''s export has their feedback');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select 1 from public.feedback', 'B can''t read it');
select is(
  (select count(*)::int from jsonb_each(public.export_my_data()) where value <> '[]'), 0,
  'T6-10: B has no data, so the export is empty: no system foods and nothing of A'
);

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated", "app_metadata": {"role": "admin"}}';
select is((select count(*)::int from public.feedback), 1, 'an admin reads the feedback');
select is(jsonb_array_length(public.export_my_data() -> 'feedback'), 0, 'but it is not in their own export');

select * from finish();
rollback;
