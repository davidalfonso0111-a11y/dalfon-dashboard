-- AB structured — instellingen per account (volgorde van de blokken op Vandaag en welke nieuws-folders je ziet).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261013010000_ideas.sql.

create table if not exists public.user_settings (
  user_id     uuid primary key default auth.uid()
                references auth.users (id) on delete cascade,
  -- Volgorde van de blokken onder het statuspaneel, bv. {news,tasks,payments}.
  today_order text[] not null default '{}'
                check (cardinality(today_order) <= 10),
  -- Welke ForexFactory-folders je op Vandaag ziet: high (rood), medium (oranje), low (geel), holiday.
  news_impacts text[] not null default '{high,medium,low,holiday}'
                check (cardinality(news_impacts) between 1 and 4),
  updated_at  timestamptz not null default now()
);

comment on table public.user_settings is 'Eigen instellingen van de gebruiker (één rij per account).';

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

alter table public.user_settings enable row level security;
alter table public.user_settings force row level security;

revoke all on public.user_settings from anon;
grant select, insert, update, delete on public.user_settings to authenticated;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own" on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own" on public.user_settings
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own" on public.user_settings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own" on public.user_settings
  for delete to authenticated using (user_id = (select auth.uid()));
