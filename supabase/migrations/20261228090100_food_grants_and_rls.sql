-- Phase 1, migration 2 of 3: who may touch the food tables (NFR-1.6, D-30).
-- Same two layers as Phase 0: GRANTs for the tables, RLS policies for the rows.

-- Admins may change system foods (FR-1.6, P1-D-7). app_metadata can only be set in the Supabase
-- dashboard or with the service-role key, never by the user.
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin', false);
$$;

revoke execute on function public.is_admin() from public, anon, authenticated, service_role;
grant execute on function public.is_admin() to authenticated;

-- ---- 1. Grants -------------------------------------------------------------------------

revoke all on table
  public.foods, public.food_servings, public.log_entries, public.favourite_foods
  from anon, authenticated, service_role;

-- Unlike Phase 0's tables, users may delete these rows (P1-D-6).
grant select, insert, update, delete on table
  public.foods, public.food_servings, public.log_entries
  to authenticated;
grant select, insert, delete on table public.favourite_foods to authenticated;

-- ---- 2. Row level security -------------------------------------------------------------

alter table public.foods enable row level security;
alter table public.food_servings enable row level security;
alter table public.log_entries enable row level security;
alter table public.favourite_foods enable row level security;

-- foods: everyone reads system foods; a custom food is its owner's only (FR-1.19).
create policy "Users can read system foods and their own foods"
  on public.foods for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

create policy "Users can add their own foods, admins system foods"
  on public.foods for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  );

create policy "Users can change their own foods, admins system foods"
  on public.foods for update to authenticated
  using (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  )
  with check (
    owner_id = (select auth.uid())
    or (owner_id is null and (select public.is_admin()))
  );

-- System foods are hidden, never deleted, so nobody may delete them here.
create policy "Users can delete their own foods"
  on public.foods for delete to authenticated
  using (owner_id = (select auth.uid()));

-- food_servings: follow their food. The sub-select on foods goes through the policies above.
create policy "Users can read the servings of foods they can read"
  on public.food_servings for select to authenticated
  using (exists (select 1 from public.foods f where f.id = food_id));

create policy "Users can add servings to foods they can change"
  on public.food_servings for insert to authenticated
  with check (
    exists (
      select 1 from public.foods f
      where f.id = food_id
        and (
          f.owner_id = (select auth.uid())
          or (f.owner_id is null and (select public.is_admin()))
        )
    )
  );

create policy "Users can change servings of foods they can change"
  on public.food_servings for update to authenticated
  using (
    exists (
      select 1 from public.foods f
      where f.id = food_id
        and (
          f.owner_id = (select auth.uid())
          or (f.owner_id is null and (select public.is_admin()))
        )
    )
  )
  with check (
    exists (
      select 1 from public.foods f
      where f.id = food_id
        and (
          f.owner_id = (select auth.uid())
          or (f.owner_id is null and (select public.is_admin()))
        )
    )
  );

create policy "Users can delete servings of foods they can change"
  on public.food_servings for delete to authenticated
  using (
    exists (
      select 1 from public.foods f
      where f.id = food_id
        and (
          f.owner_id = (select auth.uid())
          or (f.owner_id is null and (select public.is_admin()))
        )
    )
  );

-- log_entries: own rows only, and only for foods the user can see.
create policy "Users can read their own entries"
  on public.log_entries for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can add their own entries"
  on public.log_entries for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (food_id is null or exists (select 1 from public.foods f where f.id = food_id))
  );

create policy "Users can change their own entries"
  on public.log_entries for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (food_id is null or exists (select 1 from public.foods f where f.id = food_id))
  );

create policy "Users can delete their own entries"
  on public.log_entries for delete to authenticated
  using (user_id = (select auth.uid()));

-- favourite_foods: own rows only, and only for foods the user can see.
create policy "Users can read their own favourites"
  on public.favourite_foods for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can add their own favourites"
  on public.favourite_foods for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.foods f where f.id = food_id)
  );

create policy "Users can remove their own favourites"
  on public.favourite_foods for delete to authenticated
  using (user_id = (select auth.uid()));
