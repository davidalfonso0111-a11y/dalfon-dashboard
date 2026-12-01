-- AB structured — AI-postvak: voorstellen van je Telegram-assistent, die jij zelf goedkeurt of weigert.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261027010000_certificates.sql.
--
-- De bot voegt rijen toe via de server (service-role, alleen in src/lib/bot/db.ts). Jij (ingelogd)
-- kunt rijen lezen, afhandelen en verwijderen, maar niet zelf toevoegen: dat is bewust zo.

create table if not exists public.ai_inbox (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null
                  references auth.users (id) on delete cascade,
  kind          text not null
                  check (kind in ('task', 'idea', 'note')),
  title         text not null
                  check (char_length(btrim(title)) between 1 and 120),
  body          text
                  check (body is null or char_length(body) <= 2000),
  due_date      date,
  status        text not null default 'new'
                  check (status in ('new', 'accepted', 'dismissed')),
  processed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.ai_inbox is 'Voorstellen van de Telegram-assistent; pas na jouw goedkeuring worden het echte taken of ideeën.';

create index if not exists ai_inbox_user_status_idx
  on public.ai_inbox (user_id, status, created_at desc);

drop trigger if exists ai_inbox_set_updated_at on public.ai_inbox;
create trigger ai_inbox_set_updated_at
  before update on public.ai_inbox
  for each row execute function public.set_updated_at();

alter table public.ai_inbox enable row level security;
alter table public.ai_inbox force row level security;

revoke all on public.ai_inbox from anon;
-- Geen insert voor ingelogde gebruikers: alleen de bot (via de server) voegt toe.
revoke all on public.ai_inbox from authenticated;
grant select, update, delete on public.ai_inbox to authenticated;

drop policy if exists "ai_inbox_select_own" on public.ai_inbox;
create policy "ai_inbox_select_own" on public.ai_inbox
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ai_inbox_update_own" on public.ai_inbox;
create policy "ai_inbox_update_own" on public.ai_inbox
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "ai_inbox_delete_own" on public.ai_inbox;
create policy "ai_inbox_delete_own" on public.ai_inbox
  for delete to authenticated using (user_id = (select auth.uid()));
