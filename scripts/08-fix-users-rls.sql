-- FIX: Allow authenticated users to create/read their own row in public.users

begin;

-- Ensure RLS is enabled
alter table public.users enable row level security;

-- Allow insert when the new row id equals the authenticated uid
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='users' and policyname='users_insert_self'
  ) then
    create policy users_insert_self on public.users
      for insert
      with check ( id = auth.uid() );
  end if;
end $$;

-- Allow select of own row
do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='users' and policyname='users_select_self'
  ) then
    create policy users_select_self on public.users
      for select
      using ( id = auth.uid() );
  end if;
end $$;

commit;


