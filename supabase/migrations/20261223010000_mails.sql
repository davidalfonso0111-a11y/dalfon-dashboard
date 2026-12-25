-- Mails uit dalfondigital@gmail.com in het AI-postvak, gesorteerd door AI op categorie en dringendheid.
-- Uitvoeren in Supabase → SQL Editor. Veilig om opnieuw uit te voeren.
--
-- n8n (workflow "Postvak - mails sorteren") voegt rijen toe met de service-sleutel. Ingelogd kun je ze
-- lezen, afvinken en verwijderen, maar niet zelf toevoegen. Gmail zelf wordt nooit gewijzigd.

create table if not exists public.mails (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  message_id    text not null check (char_length(message_id) between 1 and 500),
  received_at   timestamptz not null default now(),
  from_name     text check (from_name is null or char_length(from_name) <= 200),
  from_address  text not null check (char_length(from_address) <= 254),
  reply_to      text check (reply_to is null or char_length(reply_to) <= 254),
  subject       text not null check (char_length(subject) <= 300),
  body          text check (body is null or char_length(body) <= 8000),
  category      text not null default 'overig'
                  check (category in ('aanvraag', 'klant', 'factuur', 'account', 'reclame', 'overig')),
  urgency       text not null default 'normaal' check (urgency in ('dringend', 'normaal', 'laag')),
  summary       text check (summary is null or char_length(summary) <= 300),
  action        text check (action is null or char_length(action) <= 200),
  sorted        boolean not null default false,
  status        text not null default 'new' check (status in ('new', 'done')),
  processed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Dezelfde mail kan nooit twee keer binnenkomen.
  unique (user_id, message_id)
);

comment on table public.mails is 'Kopie van binnengekomen mails, door AI ingedeeld. Alleen n8n voegt toe.';

create index if not exists mails_user_status_idx on public.mails (user_id, status, received_at desc);

drop trigger if exists mails_set_updated_at on public.mails;
create trigger mails_set_updated_at
  before update on public.mails
  for each row execute function public.set_updated_at();

alter table public.mails enable row level security;
alter table public.mails force row level security;

revoke all on public.mails from anon;
revoke all on public.mails from authenticated;
grant select, delete on public.mails to authenticated;
grant update (status, processed_at) on public.mails to authenticated;

drop policy if exists "mails_select_own" on public.mails;
create policy "mails_select_own" on public.mails
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "mails_update_own" on public.mails;
create policy "mails_update_own" on public.mails
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "mails_delete_own" on public.mails;
create policy "mails_delete_own" on public.mails
  for delete to authenticated using (user_id = (select auth.uid()));
