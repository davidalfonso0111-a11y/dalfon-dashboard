-- Leads van de publieke DALFON-homepage (/digital, later dalfonwork.shop): via het contactformulier
-- of via de assistent DALFON AI. Bezoekers mogen alleen een NIEUWE lead toevoegen, nooit lezen of wijzigen.
-- Alleen de eigenaar (user_id) ziet en beheert ze in het dashboard onder Aanvragen.
-- Veilig om opnieuw uit te voeren.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null default 'form' check (source in ('form', 'assistant')),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  company text check (company is null or char_length(company) <= 120),
  phone text check (phone is null or char_length(phone) <= 40),
  kind text not null check (kind in ('website', 'webshop', 'app', 'chatbot', 'automation', 'meeting', 'other')),
  budget text not null default 'unknown' check (budget in ('lt2500', '2500-7500', '7500-15000', 'gt15000', 'unknown')),
  timing text not null default 'unknown' check (timing in ('asap', '1-3m', 'later', 'unknown')),
  message text check (message is null or char_length(message) <= 4000),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4000),
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'won', 'lost')),
  note text check (note is null or char_length(note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_user_created_idx on public.leads (user_id, created_at desc);

comment on table public.leads is 'Aanvragen van de DALFON-homepage: contactformulier en assistent DALFON AI.';

drop trigger if exists leads_updated_at on public.leads;
create trigger leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- Rem tegen spam: maximaal 30 nieuwe leads per uur in totaal.
-- security definer, want een bezoeker mag zelf geen rijen lezen om te tellen.
create or replace function public.leads_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.leads where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Te veel aanvragen, probeer later opnieuw.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.leads_limit() from public, anon, authenticated;

drop trigger if exists leads_rate_limit on public.leads;
create trigger leads_rate_limit
  before insert on public.leads
  for each row execute function public.leads_limit();

alter table public.leads enable row level security;

grant insert on public.leads to anon;
grant select, insert, update, delete on public.leads to authenticated;

-- Iedereen (ook niet ingelogd) mag een nieuwe lead toevoegen, alleen met status "nieuw" en zonder notitie.
drop policy if exists "leads_insert_public" on public.leads;
create policy "leads_insert_public" on public.leads
  for insert to anon, authenticated
  with check (status = 'new' and note is null);

drop policy if exists "leads_select_own" on public.leads;
create policy "leads_select_own" on public.leads
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "leads_update_own" on public.leads;
create policy "leads_update_own" on public.leads
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "leads_delete_own" on public.leads;
create policy "leads_delete_own" on public.leads
  for delete to authenticated using (user_id = (select auth.uid()));
