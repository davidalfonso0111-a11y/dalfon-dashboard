-- Agenda: afspraken en herinneringen, met een melding op je toestel als het zover is.
-- Uitvoeren in Supabase → SQL Editor, na 20261223020000_push.sql. Veilig om opnieuw uit te voeren.
--
-- Taakdeadlines staan al in public.tasks (due_date); de agenda toont die automatisch, ze worden hier niet gekopieerd.
-- De Telegram-assistent (n8n, service-sleutel) mag afspraken toevoegen, wijzigen en verwijderen, en taken en ideeën
-- toevoegen. Een mailconcept van de assistent komt in ai_inbox en gaat pas weg nadat jij op Verstuur tikt.

create table if not exists public.calendar_events (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title                 text not null check (char_length(title) between 1 and 200),
  kind                  text not null default 'afspraak' check (kind in ('afspraak', 'herinnering')),
  starts_at             timestamptz not null,
  ends_at               timestamptz,
  all_day               boolean not null default false,
  notes                 text check (notes is null or char_length(notes) <= 1000),
  -- Hoeveel minuten vooraf je een melding wilt. Leeg = geen melding (bij een herinnering: op het moment zelf).
  remind_minutes_before integer check (remind_minutes_before is null or remind_minutes_before between 0 and 10080),
  remind_at             timestamptz,
  reminded_at           timestamptz,
  source                text not null default 'dashboard' check (source in ('dashboard', 'bot')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

comment on table public.calendar_events is 'Afspraken en herinneringen. Taakdeadlines komen uit public.tasks.';

create index if not exists calendar_events_user_start_idx on public.calendar_events (user_id, starts_at);
create index if not exists calendar_events_due_idx on public.calendar_events (remind_at) where reminded_at is null and remind_at is not null;

-- Berekent het meldmoment en zet "al gemeld" terug zodra tijd of melding verandert.
create or replace function public.calendar_events_prepare()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.kind = 'herinnering' and new.remind_minutes_before is null then
    new.remind_minutes_before := 0;
  end if;
  new.remind_at := case
    when new.remind_minutes_before is null then null
    else new.starts_at - make_interval(mins => new.remind_minutes_before)
  end;
  if tg_op = 'UPDATE' and (
       new.starts_at is distinct from old.starts_at
       or new.remind_minutes_before is distinct from old.remind_minutes_before
     ) then
    new.reminded_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists calendar_events_prepare on public.calendar_events;
create trigger calendar_events_prepare
  before insert or update on public.calendar_events
  for each row execute function public.calendar_events_prepare();

alter table public.calendar_events enable row level security;
alter table public.calendar_events force row level security;

revoke all on public.calendar_events from anon;
revoke all on public.calendar_events from authenticated;
grant select, insert, update, delete on public.calendar_events to authenticated;

drop policy if exists "calendar_events_own" on public.calendar_events;
create policy "calendar_events_own" on public.calendar_events
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Zet een melding klaar voor alles wat nu aan de beurt is. Gemiste meldingen ouder dan een dag vervallen.
create or replace function public.send_due_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    update public.calendar_events
       set reminded_at = now()
     where reminded_at is null
       and remind_at is not null
       and remind_at <= now()
       and remind_at > now() - interval '1 day'
    returning user_id, title, kind, starts_at, all_day
  loop
    perform public.queue_push(
      r.user_id,
      case when r.kind = 'herinnering' then 'Herinnering' else 'Afspraak' end,
      r.title || case
        when r.all_day then ''
        else ' · ' || to_char(r.starts_at at time zone 'Europe/Brussels', 'HH24:MI')
      end,
      '/agenda'
    );
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.send_due_reminders() from public, anon, authenticated;
revoke all on function public.calendar_events_prepare() from public, anon, authenticated;

-- Elke minuut controleren.
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'agenda-herinneringen') then
    perform cron.unschedule('agenda-herinneringen');
  end if;
  perform cron.schedule('agenda-herinneringen', '* * * * *', 'select public.send_due_reminders()');
end;
$$;

-- Rechten voor n8n (service-sleutel), bewust beperkt.
grant select, insert, update, delete on public.calendar_events to service_role;
grant insert on public.tasks to service_role;
grant insert on public.ideas to service_role;
-- Mailconcept: de assistent zet het klaar (insert bestond al); versturen na jouw tik op de knop in Telegram.
grant update (status, processed_at, sent_at, send_error) on public.ai_inbox to service_role;
