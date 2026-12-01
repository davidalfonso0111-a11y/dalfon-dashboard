-- AB structured — Boekhouding: trading-inkomsten en -uitgaven per maand.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261108010000_credentials.sql.

-- 1. Nieuwe functie "accounting" toelaten bij gebruikers (standaard staat ze UIT).
alter table public.user_access drop constraint if exists user_access_features_check;
alter table public.user_access add constraint user_access_features_check
  check (features <@ array['tasks', 'ideas', 'projects', 'payments', 'trading', 'accounting']::text[]);

-- 2. De regels zelf. Bedrag in eurocent: negatief = uitgave, positief = inkomst.
create table if not exists public.ledger_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null
                  references auth.users (id) on delete cascade,
  entry_month   date not null
                  check (extract(day from entry_month) = 1
                         and entry_month between date '2000-01-01' and date '2100-12-01'),
  amount_cents  bigint not null
                  check (amount_cents <> 0 and abs(amount_cents) <= 100000000),
  category      text not null
                  check (category in ('account', 'payout', 'tools', 'advice', 'other')),
  description   text not null
                  check (char_length(btrim(description)) between 1 and 120),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.ledger_entries is 'Boekhouding: trading-inkomsten (positief) en -uitgaven (negatief) per maand, in eurocent.';

create index if not exists ledger_entries_user_month_idx
  on public.ledger_entries (user_id, entry_month desc);

drop trigger if exists ledger_entries_set_updated_at on public.ledger_entries;
create trigger ledger_entries_set_updated_at
  before update on public.ledger_entries
  for each row execute function public.set_updated_at();

alter table public.ledger_entries enable row level security;
alter table public.ledger_entries force row level security;

revoke all on public.ledger_entries from anon;
grant select, insert, update, delete on public.ledger_entries to authenticated;

drop policy if exists "ledger_entries_select_own" on public.ledger_entries;
create policy "ledger_entries_select_own" on public.ledger_entries
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ledger_entries_insert_own" on public.ledger_entries;
create policy "ledger_entries_insert_own" on public.ledger_entries
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ledger_entries_update_own" on public.ledger_entries;
create policy "ledger_entries_update_own" on public.ledger_entries
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "ledger_entries_delete_own" on public.ledger_entries;
create policy "ledger_entries_delete_own" on public.ledger_entries
  for delete to authenticated using (user_id = (select auth.uid()));
