-- Taken per project: een taak kan (optioneel) bij een project horen.
-- Wordt het project verwijderd, dan blijft de taak bestaan zonder project.
alter table public.tasks
  add column if not exists project_id uuid references public.projects (id) on delete set null;

comment on column public.tasks.project_id is 'Optioneel: het project waar deze taak bij hoort.';

create index if not exists tasks_project_idx on public.tasks (user_id, project_id);
