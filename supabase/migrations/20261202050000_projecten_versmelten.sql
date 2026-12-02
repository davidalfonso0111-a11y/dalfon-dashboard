-- Projecten versmelten: één project kan nu meerdere Vercel-projecten en GitHub-repo's hebben.
-- vercel_project_id en github_repo blijven de eerste; de rest komt in deze lijsten.
-- Veilig om opnieuw uit te voeren.

alter table public.projects add column if not exists extra_vercel_ids text[] not null default '{}';
alter table public.projects add column if not exists extra_github_repos text[] not null default '{}';

alter table public.projects drop constraint if exists projects_extra_vercel_ids_check;
alter table public.projects add constraint projects_extra_vercel_ids_check
  check (cardinality(extra_vercel_ids) <= 10
         and array_to_string(extra_vercel_ids, ',') ~ '^(prj_[A-Za-z0-9]{6,64}(,prj_[A-Za-z0-9]{6,64})*)?$');

alter table public.projects drop constraint if exists projects_extra_github_repos_check;
alter table public.projects add constraint projects_extra_github_repos_check
  check (cardinality(extra_github_repos) <= 10
         and array_to_string(extra_github_repos, ',') ~ '^([A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}(,[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100})*)?$');

comment on column public.projects.extra_vercel_ids is 'Extra Vercel-projecten na samenvoegen (de eerste staat in vercel_project_id).';
comment on column public.projects.extra_github_repos is 'Extra GitHub-repo''s na samenvoegen (de eerste staat in github_repo).';

-- ---------------------------------------------------------------------
-- Project verwijderen: geld blijft. ledger_entries.project_id staat al op
-- "on delete set null" (regels blijven bestaan, tellen mee in Boekhouding en
-- Financiën). Nieuw: de projectnaam wordt in de regel bewaard, zodat je na
-- het verwijderen nog ziet van welk project het geld kwam.
-- ---------------------------------------------------------------------
alter table public.ledger_entries add column if not exists project_name text
  check (project_name is null or char_length(project_name) <= 60);

comment on column public.ledger_entries.project_name is 'Naam van het project op het moment van boeken (blijft na verwijderen van het project).';

-- Bestaande regels aanvullen.
update public.ledger_entries l
   set project_name = p.name
  from public.projects p
 where l.project_id = p.id and l.project_name is distinct from p.name;

-- Bij elke regel met een project: naam meteen meeschrijven.
create or replace function public.ledger_entries_fill_project_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.project_id is not null then
    select p.name into new.project_name from public.projects p where p.id = new.project_id;
  end if;
  return new;
end;
$$;

drop trigger if exists ledger_entries_project_name on public.ledger_entries;
create trigger ledger_entries_project_name
  before insert or update of project_id on public.ledger_entries
  for each row execute function public.ledger_entries_fill_project_name();

-- Project hernoemd: naam in de regels mee aanpassen.
create or replace function public.projects_sync_ledger_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is distinct from old.name then
    update public.ledger_entries set project_name = new.name where project_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists projects_ledger_name on public.projects;
create trigger projects_ledger_name
  after update of name on public.projects
  for each row execute function public.projects_sync_ledger_name();
