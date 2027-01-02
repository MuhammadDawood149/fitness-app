-- Phase 7: the language of the app follows the account (FR-7.3, P7-D-3).
create type public.app_language as enum ('en', 'ur');

-- Empty until the app has saved it once; the app then uses the language of the phone.
alter table public.profiles add column language public.app_language;
comment on column public.profiles.language is 'The language of the app, reminders and emails.';
