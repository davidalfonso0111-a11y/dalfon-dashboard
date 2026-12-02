-- Dalfon Dashboard — uitbreiding: projecten gekoppeld aan ideeën, AI Clipper (clipping), inkomsten per dag.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261201010000_financien.sql.
-- Veilig om opnieuw te draaien: niets wordt dubbel aangemaakt en er worden geen gegevens gewist.

-- =====================================================================
-- 1. Nieuwe functie "clipping" toelaten bij gebruikers (standaard UIT).
-- =====================================================================
alter table public.user_access drop constraint if exists user_access_features_check;
alter table public.user_access add constraint user_access_features_check
  check (features <@ array['tasks', 'ideas', 'projects', 'payments', 'trading', 'accounting', 'clipping']::text[]);

-- =====================================================================
-- 2. Projecten: details, voortgang, intern/extern, verdiensten en koppeling met een idee.
-- =====================================================================
alter table public.projects add column if not exists description text;
alter table public.projects add column if not exists scope text not null default 'internal';
alter table public.projects add column if not exists status text not null default 'active';
alter table public.projects add column if not exists progress smallint not null default 0;
alter table public.projects add column if not exists client text;
alter table public.projects add column if not exists budget_cents bigint;
alter table public.projects add column if not exists deadline date;
alter table public.projects add column if not exists idea_id uuid references public.ideas (id) on delete set null;

alter table public.projects drop constraint if exists projects_description_check;
alter table public.projects add constraint projects_description_check
  check (description is null or char_length(description) <= 2000);
alter table public.projects drop constraint if exists projects_scope_check;
alter table public.projects add constraint projects_scope_check check (scope in ('internal', 'external'));
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check check (status in ('active', 'paused', 'done'));
alter table public.projects drop constraint if exists projects_progress_check;
alter table public.projects add constraint projects_progress_check check (progress between 0 and 100);
alter table public.projects drop constraint if exists projects_client_check;
alter table public.projects add constraint projects_client_check
  check (client is null or char_length(btrim(client)) between 1 and 80);
alter table public.projects drop constraint if exists projects_budget_check;
alter table public.projects add constraint projects_budget_check
  check (budget_cents is null or budget_cents between 0 and 10000000000);

comment on column public.projects.scope is 'internal = eigen project, external = voor een klant.';
comment on column public.projects.progress is 'Voortgang in procent (0–100), zelf ingesteld met de schuifbalk.';
comment on column public.projects.budget_cents is 'Verwachte opbrengst in eurocent (optioneel).';
comment on column public.projects.idea_id is 'Het idee waaruit dit project ontstond (optioneel).';

-- Eén project per idee.
create unique index if not exists projects_idea_unique on public.projects (idea_id) where idea_id is not null;

-- =====================================================================
-- 3. Boekhouding: exacte datum (voor "vandaag verdiend") en optioneel een project.
-- =====================================================================
alter table public.ledger_entries add column if not exists entry_date date;
update public.ledger_entries set entry_date = entry_month where entry_date is null;
alter table public.ledger_entries alter column entry_date set default current_date;
alter table public.ledger_entries alter column entry_date set not null;
alter table public.ledger_entries drop constraint if exists ledger_entries_date_check;
alter table public.ledger_entries add constraint ledger_entries_date_check
  check (date_trunc('month', entry_date)::date = entry_month);

alter table public.ledger_entries add column if not exists project_id uuid
  references public.projects (id) on delete set null;

create index if not exists ledger_entries_user_date_idx on public.ledger_entries (user_id, entry_date desc);
create index if not exists ledger_entries_project_idx on public.ledger_entries (project_id) where project_id is not null;

-- =====================================================================
-- 4. AI Clipper: campagnes en clips.
-- =====================================================================
create table if not exists public.clip_campaigns (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  -- Vergoeding per 1.000 views, in eurocent (optioneel).
  rate_cents        integer check (rate_cents is null or rate_cents between 0 and 1000000),
  budget_cents      bigint check (budget_cents is null or budget_cents between 0 and 10000000000),
  status            text not null default 'active' check (status in ('active', 'ended')),
  url               text check (url is null or (char_length(url) <= 500 and url ~ '^https://')),
  note              text check (note is null or char_length(note) <= 1000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on table public.clip_campaigns is 'Clipping-campagnes (bv. Whop/Clipify) met vergoeding per 1.000 views.';

create table if not exists public.clips (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  campaign_id   uuid references public.clip_campaigns (id) on delete set null,
  platform      text not null check (platform in ('tiktok', 'instagram', 'youtube', 'other')),
  title         text not null check (char_length(btrim(title)) between 1 and 120),
  url           text check (url is null or (char_length(url) <= 500 and url ~ '^https://')),
  posted_on     date not null default current_date,
  views         bigint not null default 0 check (views between 0 and 100000000000),
  likes         bigint not null default 0 check (likes between 0 and 100000000000),
  comments      bigint not null default 0 check (comments between 0 and 100000000000),
  shares        bigint not null default 0 check (shares between 0 and 100000000000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.clips is 'Geposte clips met hun cijfers (zelf bijgewerkt).';

create index if not exists clip_campaigns_user_idx on public.clip_campaigns (user_id, status);
create index if not exists clips_user_posted_idx on public.clips (user_id, posted_on desc);
create index if not exists clips_campaign_idx on public.clips (campaign_id) where campaign_id is not null;

drop trigger if exists clip_campaigns_set_updated_at on public.clip_campaigns;
create trigger clip_campaigns_set_updated_at
  before update on public.clip_campaigns
  for each row execute function public.set_updated_at();
drop trigger if exists clips_set_updated_at on public.clips;
create trigger clips_set_updated_at
  before update on public.clips
  for each row execute function public.set_updated_at();

alter table public.clip_campaigns enable row level security;
alter table public.clip_campaigns force row level security;
alter table public.clips enable row level security;
alter table public.clips force row level security;

revoke all on public.clip_campaigns from anon;
revoke all on public.clips from anon;
grant select, insert, update, delete on public.clip_campaigns to authenticated;
grant select, insert, update, delete on public.clips to authenticated;

drop policy if exists "clip_campaigns_select_own" on public.clip_campaigns;
create policy "clip_campaigns_select_own" on public.clip_campaigns
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "clip_campaigns_insert_own" on public.clip_campaigns;
create policy "clip_campaigns_insert_own" on public.clip_campaigns
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "clip_campaigns_update_own" on public.clip_campaigns;
create policy "clip_campaigns_update_own" on public.clip_campaigns
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "clip_campaigns_delete_own" on public.clip_campaigns;
create policy "clip_campaigns_delete_own" on public.clip_campaigns
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "clips_select_own" on public.clips;
create policy "clips_select_own" on public.clips
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "clips_insert_own" on public.clips;
create policy "clips_insert_own" on public.clips
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "clips_update_own" on public.clips;
create policy "clips_update_own" on public.clips
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "clips_delete_own" on public.clips;
create policy "clips_delete_own" on public.clips
  for delete to authenticated using (user_id = (select auth.uid()));
