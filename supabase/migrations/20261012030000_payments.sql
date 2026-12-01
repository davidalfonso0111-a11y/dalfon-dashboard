-- Personal OS — fase 4: betalingen (abonnementen en andere dingen die je moet betalen).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261012020000_github_repo.sql.
-- Alles wordt handmatig door jou ingevoerd. Er wordt niets automatisch betaald of verstuurd.

create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  name         text not null
                 check (char_length(btrim(name)) between 1 and 80),
  -- Bedrag in eurocent (optioneel).
  amount_cents integer
                 check (amount_cents is null or amount_cents between 0 and 100000000),
  due_date     date not null,
  repeat       text not null default 'none'
                 check (repeat in ('none', 'monthly', 'yearly')),
  -- Dag van de maand waarop de betaling terugkomt (zodat 31 jan → 28 feb → 31 mrt blijft werken).
  anchor_day   smallint
                 check (anchor_day is null or anchor_day between 1 and 31),
  -- Eenmalig: wanneer betaald. Terugkerend: wanneer laatst betaald.
  paid_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.payments is 'Betalingen die je zelf invoert. Alleen een overzicht, er wordt nooit iets echt betaald.';

create index if not exists payments_user_due_idx
  on public.payments (user_id, due_date);

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.payments enable row level security;
alter table public.payments force row level security;

revoke all on public.payments from anon;
grant select, insert, update, delete on public.payments to authenticated;

drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own" on public.payments
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "payments_insert_own" on public.payments;
create policy "payments_insert_own" on public.payments
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "payments_update_own" on public.payments;
create policy "payments_update_own" on public.payments
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "payments_delete_own" on public.payments;
create policy "payments_delete_own" on public.payments
  for delete to authenticated
  using (user_id = (select auth.uid()));
