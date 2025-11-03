-- FIX: Create notification_logs table for email/in-app delivery tracking
-- Run this after base schema is applied

create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  recipient_email text,
  user_id uuid,
  type text not null check (type in ('invitation','verification','reminder','generic')),
  status text not null check (status in ('success','failure','retry')),
  error text,
  context jsonb,
  created_at timestamptz not null default now()
);

create index if not exists notification_logs_created_at_idx on public.notification_logs (created_at desc);
create index if not exists notification_logs_user_idx on public.notification_logs (user_id);
create index if not exists notification_logs_email_idx on public.notification_logs (recipient_email);

-- RLS: allow owners/admins to read, only server roles to insert
alter table public.notification_logs enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'notification_logs' and policyname = 'admin_can_read_logs'
  ) then
    create policy admin_can_read_logs
      on public.notification_logs
      for select
      using (
        exists (
          select 1 from public.users u
          where u.id = auth.uid() and u.role = 'admin'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'notification_logs' and policyname = 'owner_can_read_their_logs'
  ) then
    create policy owner_can_read_their_logs
      on public.notification_logs
      for select
      using (
        user_id is not null and user_id = auth.uid()
        or (recipient_email is not null and recipient_email = (select email from auth.users where id = auth.uid()))
      );
  end if;
end $$;


