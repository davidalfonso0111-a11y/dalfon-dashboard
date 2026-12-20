-- Aanvragen via de publieke landingspage van Dalfon Digital (/digital, later dalfonwork.shop).
-- Bezoekers (niet ingelogd) mogen alleen een NIEUWE aanvraag toevoegen, nooit lezen of wijzigen.
-- Alleen de eigenaar (user_id) ziet en beheert ze in het dashboard onder Aanvragen.
-- Veilig om opnieuw uit te voeren.

create table if not exists public.aanvragen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200 and email like '%_@_%'),
  company text check (company is null or char_length(company) <= 120),
  phone text check (phone is null or char_length(phone) <= 40),
  kind text not null check (kind in ('website', 'app', 'software', 'automation', 'other')),
  budget text not null default 'unknown' check (budget in ('lt1000', '1000-3000', '3000-7500', 'gt7500', 'unknown')),
  timing text not null default 'flexible' check (timing in ('asap', 'month', 'quarter', 'flexible')),
  description text not null check (char_length(description) between 20 and 4000),
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'won', 'lost')),
  note text check (note is null or char_length(note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists aanvragen_user_created_idx on public.aanvragen (user_id, created_at desc);

comment on table public.aanvragen is 'Aanvragen voor software/apps via de landingspage van Dalfon Digital.';

drop trigger if exists aanvragen_updated_at on public.aanvragen;
create trigger aanvragen_updated_at
  before update on public.aanvragen
  for each row execute function public.set_updated_at();

-- Rem tegen spam: maximaal 30 nieuwe aanvragen per uur in totaal.
-- security definer, want een bezoeker mag zelf geen rijen lezen om te tellen.
create or replace function public.aanvragen_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.aanvragen where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Te veel aanvragen, probeer later opnieuw.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.aanvragen_limit() from public, anon, authenticated;

drop trigger if exists aanvragen_rate_limit on public.aanvragen;
create trigger aanvragen_rate_limit
  before insert on public.aanvragen
  for each row execute function public.aanvragen_limit();

alter table public.aanvragen enable row level security;

grant insert on public.aanvragen to anon;
grant select, insert, update, delete on public.aanvragen to authenticated;

-- Iedereen (ook niet ingelogd) mag een nieuwe aanvraag toevoegen, alleen met status "nieuw" en zonder notitie.
drop policy if exists "aanvragen_insert_public" on public.aanvragen;
create policy "aanvragen_insert_public" on public.aanvragen
  for insert to anon, authenticated
  with check (status = 'new' and note is null);

drop policy if exists "aanvragen_select_own" on public.aanvragen;
create policy "aanvragen_select_own" on public.aanvragen
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "aanvragen_update_own" on public.aanvragen;
create policy "aanvragen_update_own" on public.aanvragen
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "aanvragen_delete_own" on public.aanvragen;
create policy "aanvragen_delete_own" on public.aanvragen
  for delete to authenticated using (user_id = (select auth.uid()));
