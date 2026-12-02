-- Portfolio: afgeronde externe projecten met een eigen portfoliotekst.
-- Veilig om opnieuw uit te voeren.

-- Jouw portfoliotekst (leeg = het dashboard stelt er zelf een voor).
alter table public.projects add column if not exists portfolio_text text
  check (portfolio_text is null or char_length(portfolio_text) <= 4000);

-- Wanneer het project afgerond werd (voor de periode in je portfolio).
alter table public.projects add column if not exists finished_on date;

comment on column public.projects.portfolio_text is 'Eigen uitleg voor het portfolio. Leeg = voorstel van het dashboard.';
comment on column public.projects.finished_on is 'Datum waarop het project op Afgerond kwam.';

-- Bestaande afgeronde projecten: laatste wijziging als einddatum.
update public.projects
   set finished_on = updated_at::date
 where status = 'done' and finished_on is null;

-- Automatisch bijhouden: op Afgerond → vandaag; terug open → leeg.
create or replace function public.projects_track_finished()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    new.finished_on := coalesce(new.finished_on, current_date);
  elsif new.status <> 'done' then
    new.finished_on := null;
  end if;
  return new;
end;
$$;

drop trigger if exists projects_finished on public.projects;
create trigger projects_finished
  before insert or update of status on public.projects
  for each row execute function public.projects_track_finished();
