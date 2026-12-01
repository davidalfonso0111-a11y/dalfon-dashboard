-- Personal OS — fase 3a: projecten en onderdelen (websites, API's, n8n)
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261012000000_tasks.sql.

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  name        text not null
                check (char_length(btrim(name)) between 1 and 60),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.projects is 'Projecten die jij zelf aanmaakt en ordent. Nooit door externe diensten aangepast.';

create index if not exists projects_user_order_idx
  on public.projects (user_id, sort_order);

create table if not exists public.project_links (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid()
                     references auth.users (id) on delete cascade,
  project_id       uuid not null
                     references public.projects (id) on delete cascade,
  label            text not null
                     check (char_length(btrim(label)) between 1 and 40),
  url              text not null
                     check (char_length(url) <= 500 and url ~ '^https://'),
  kind             text not null default 'website'
                     check (kind in ('website', 'api', 'admin', 'n8n', 'other')),
  sort_order       integer not null default 0,
  -- Laatst bekende resultaat van de online-check (alleen informatief).
  last_state       text check (last_state in ('ok', 'down')),
  last_status      integer,
  last_checked_at  timestamptz,
  last_ok_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.project_links is 'Onderdelen van een project (URL + type). De server doet er alleen een GET-controle op.';
comment on column public.project_links.last_state is 'ok of down. Een onbekend resultaat wordt bewust niet bewaard.';

create index if not exists project_links_project_idx
  on public.project_links (project_id, sort_order);
create index if not exists project_links_user_idx
  on public.project_links (user_id);

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists project_links_set_updated_at on public.project_links;
create trigger project_links_set_updated_at
  before update on public.project_links
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.projects enable row level security;
alter table public.projects force row level security;
alter table public.project_links enable row level security;
alter table public.project_links force row level security;

revoke all on public.projects from anon;
revoke all on public.project_links from anon;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.project_links to authenticated;

-- projects
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own" on public.projects
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own" on public.projects
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own" on public.projects
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own" on public.projects
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- project_links: een onderdeel hoort altijd bij een project van dezelfde eigenaar
drop policy if exists "project_links_select_own" on public.project_links;
create policy "project_links_select_own" on public.project_links
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "project_links_insert_own" on public.project_links;
create policy "project_links_insert_own" on public.project_links
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = (select auth.uid())
    )
  );

drop policy if exists "project_links_update_own" on public.project_links;
create policy "project_links_update_own" on public.project_links
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = (select auth.uid())
    )
  );

drop policy if exists "project_links_delete_own" on public.project_links;
create policy "project_links_delete_own" on public.project_links
  for delete to authenticated
  using (user_id = (select auth.uid()));
