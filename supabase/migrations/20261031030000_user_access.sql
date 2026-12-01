-- AB structured — gebruikersbeheer: wie naast de superadmin mag inloggen en welke functies aan staan.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261031020000_ai_inbox_email.sql.

create table if not exists public.user_access (
  user_id     uuid primary key
                references auth.users (id) on delete cascade,
  features    text[] not null default '{}'
                check (features <@ array['tasks', 'ideas', 'projects', 'payments', 'trading']::text[]),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.user_access is 'Beheerde gebruikers en hun functies. Alleen de superadmin (via de server) schrijft hier; een gebruiker kan alleen zijn eigen rij lezen.';

drop trigger if exists user_access_set_updated_at on public.user_access;
create trigger user_access_set_updated_at
  before update on public.user_access
  for each row execute function public.set_updated_at();

alter table public.user_access enable row level security;
alter table public.user_access force row level security;

revoke all on public.user_access from anon;
revoke all on public.user_access from authenticated;
grant select on public.user_access to authenticated;

drop policy if exists "user_access_select_own" on public.user_access;
create policy "user_access_select_own" on public.user_access
  for select to authenticated using (user_id = (select auth.uid()));
