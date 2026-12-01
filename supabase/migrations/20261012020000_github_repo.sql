-- Personal OS — fase 3b: GitHub-repo per project (alleen om "laatste commit" te tonen).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261012010000_projects.sql.
-- Er wordt enkel de naam van de repo bewaard (eigenaar/naam), geen token of andere gegevens.

alter table public.projects
  add column if not exists github_repo text
  check (
    github_repo is null
    or github_repo ~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$'
  );

comment on column public.projects.github_repo is 'Optioneel: GitHub-repo als eigenaar/naam. Wordt enkel gelezen om de laatste commit te tonen.';
