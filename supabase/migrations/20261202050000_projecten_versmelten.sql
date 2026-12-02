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
