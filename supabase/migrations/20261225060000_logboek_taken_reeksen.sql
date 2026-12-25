-- "Wat deed Eunice" in het dashboard, prioriteit/subtaken/herhaling bij taken, en afsprakenreeksen.
-- Alleen toevoegingen: de vorige versie van het dashboard blijft gewoon werken.

-- 1. Eigen logboek lezen en een wijziging terugdraaien.
grant select on public.bot_log to authenticated;
create policy bot_log_eigen_lezen on public.bot_log for select to authenticated using (user_id = (select auth.uid()));

create function public.dashboard_herstel(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd'; end if;
  -- bot_dashboard herstelt alleen regels van de meegegeven gebruiker; dat is altijd de ingelogde.
  return public.bot_dashboard(auth.uid(), 'herstel', null, p_id::text);
end $$;
revoke all on function public.dashboard_herstel(bigint) from public, anon;
grant execute on function public.dashboard_herstel(bigint) to authenticated;

-- 2. Taken. Alle kolommen mogen leeg zijn, zodat oude logboekregels terug te zetten blijven.
alter table public.tasks
  add column priority text check (priority in ('hoog', 'laag')),
  add column repeat text check (repeat in ('daily', 'weekly', 'monthly')),
  add column parent_id uuid references public.tasks (id) on delete set null;
create index tasks_parent_id_idx on public.tasks (parent_id) where parent_id is not null;

-- Een subtaak hoort bij een eigen hoofdtaak, één niveau diep.
create function public.tasks_controleer_hoofdtaak() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.parent_id is not null and (new.parent_id = new.id or not exists (
    select 1 from public.tasks p where p.id = new.parent_id and p.user_id = new.user_id and p.parent_id is null)) then
    raise exception 'Ongeldige hoofdtaak';
  end if;
  return new;
end $$;
create trigger tasks_controleer_hoofdtaak before insert or update of parent_id on public.tasks
  for each row execute function public.tasks_controleer_hoofdtaak();

-- Een herhalende taak afvinken (dashboard of Eunice) maakt meteen de volgende, met open subtaken.
create function public.tasks_herhaal() returns trigger
language plpgsql set search_path = '' as $$
declare
  stap interval := case new.repeat when 'daily' then interval '1 day' when 'weekly' then interval '1 week' else interval '1 month' end;
  vandaag date := (now() at time zone 'Europe/Brussels')::date;
  volgende date := coalesce(new.due_date, vandaag);
  nieuw_id uuid;
begin
  loop
    volgende := (volgende + stap)::date;
    exit when volgende >= vandaag;
  end loop;
  insert into public.tasks (user_id, title, due_date, project_id, priority, repeat)
    values (new.user_id, new.title, volgende, new.project_id, new.priority, new.repeat) returning id into nieuw_id;
  insert into public.tasks (user_id, title, parent_id, project_id, priority)
    select s.user_id, s.title, nieuw_id, s.project_id, s.priority from public.tasks s where s.parent_id = new.id order by s.created_at;
  -- De afgevinkte taak herhaalt niet meer, zodat opnieuw afvinken geen dubbele maakt.
  new.repeat := null;
  return new;
end $$;
create trigger tasks_herhaal before update of completed_at on public.tasks
  for each row when (old.completed_at is null and new.completed_at is not null and new.repeat is not null and new.parent_id is null)
  execute function public.tasks_herhaal();

-- 3. Herhalende afspraken: elke keer is een gewone rij, met hetzelfde reeksnummer.
alter table public.calendar_events add column series_id uuid;
create index calendar_events_series_idx on public.calendar_events (series_id) where series_id is not null;
