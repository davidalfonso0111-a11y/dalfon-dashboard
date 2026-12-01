-- Personal OS — fase 1: takenlijst
-- Uitvoeren in Supabase → SQL Editor (één keer).

create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  title         text not null
                  check (char_length(btrim(title)) between 1 and 200),
  due_date      date,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.tasks is 'Persoonlijke taken (lokaal beheerd, nooit door externe diensten aangepast).';
comment on column public.tasks.due_date is 'Optionele deadline als kalenderdatum (Belgische tijd).';
comment on column public.tasks.completed_at is 'NULL = nog open. Ingevuld = afgevinkt (UTC).';

create index if not exists tasks_user_open_idx
  on public.tasks (user_id, completed_at, due_date);

-- updated_at automatisch bijwerken
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Row Level Security: alleen de eigenaar ziet en wijzigt zijn eigen rijen.
alter table public.tasks enable row level security;
alter table public.tasks force row level security;

-- Niet-ingelogde bezoekers krijgen helemaal geen rechten op deze tabel.
revoke all on public.tasks from anon;
grant select, insert, update, delete on public.tasks to authenticated;

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated
  using (user_id = (select auth.uid()));
