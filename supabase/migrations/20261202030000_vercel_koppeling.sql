-- Dalfon dashboard: een project koppelen aan een Vercel-project (alleen het ID, geen token).
-- Eén keer uitvoeren in de Supabase SQL Editor. Veilig om opnieuw te draaien.

begin;

alter table public.projects add column if not exists vercel_project_id text;

alter table public.projects drop constraint if exists projects_vercel_project_id_check;
alter table public.projects
  add constraint projects_vercel_project_id_check
  check (vercel_project_id is null or vercel_project_id ~ '^prj_[A-Za-z0-9]{6,64}$');

-- Eén Vercel-project hoort bij hooguit één dashboard-project (per gebruiker).
create unique index if not exists projects_user_vercel_idx
  on public.projects (user_id, vercel_project_id)
  where vercel_project_id is not null;

commit;
