-- AB structured — Tokens: jouw sleutels en tokens met vervaldatum.
-- De app bewaart NOOIT de waarde van een sleutel, alleen naam, waarvoor, waar hij staat, vervaldatum en notitie.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261107010000_trade_outcome.sql.

create table if not exists public.credentials (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null
                references auth.users (id) on delete cascade,
  name        text not null
                check (char_length(btrim(name)) between 1 and 80),
  purpose     text
                check (purpose is null or char_length(purpose) <= 200),
  location    text
                check (location is null or char_length(location) <= 120),
  expires_on  date,
  note        text
                check (note is null or char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.credentials is 'Overzicht van sleutels en tokens met vervaldatum. Nooit de geheime waarde zelf.';

create index if not exists credentials_user_expires_idx
  on public.credentials (user_id, expires_on);

drop trigger if exists credentials_set_updated_at on public.credentials;
create trigger credentials_set_updated_at
  before update on public.credentials
  for each row execute function public.set_updated_at();

alter table public.credentials enable row level security;
alter table public.credentials force row level security;

revoke all on public.credentials from anon;
grant select, insert, update, delete on public.credentials to authenticated;

drop policy if exists "credentials_select_own" on public.credentials;
create policy "credentials_select_own" on public.credentials
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "credentials_insert_own" on public.credentials;
create policy "credentials_insert_own" on public.credentials
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "credentials_update_own" on public.credentials;
create policy "credentials_update_own" on public.credentials
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "credentials_delete_own" on public.credentials;
create policy "credentials_delete_own" on public.credentials
  for delete to authenticated using (user_id = (select auth.uid()));
