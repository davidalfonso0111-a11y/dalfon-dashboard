-- Dalfon dashboard — Financiën: bron per boekhoudregel en je bezittingen (rekeningen en BTC).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261117010000_breakeven_bij_winst.sql.
-- Veilig om opnieuw te draaien: niets wordt dubbel aangemaakt en er worden geen gegevens gewist.

-- 1. Bron van een boekhoudregel: waar het geld vandaan komt (of waarvoor het uitgegeven werd).
--    Bestaande regels waren allemaal trading, dus dat is de standaard.
alter table public.ledger_entries
  add column if not exists source text not null default 'trading';
alter table public.ledger_entries drop constraint if exists ledger_entries_source_check;
alter table public.ledger_entries add constraint ledger_entries_source_check
  check (source in ('trading', 'ai', 'clipping', 'projects', 'other'));

comment on column public.ledger_entries.source is 'Bron: trading, ai, clipping, projects of other.';

-- 2. Bezittingen: bankrekeningen (eurocent) en bitcoin (satoshi). Samen = je vermogen.
create table if not exists public.holdings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null
                  references auth.users (id) on delete cascade,
  kind          text not null
                  check (kind in ('bank', 'btc', 'other')),
  name          text not null
                  check (char_length(btrim(name)) between 1 and 60),
  -- Bank en overig: saldo in eurocent. BTC: hoeveelheid in satoshi (1 BTC = 100.000.000 sat).
  amount_cents  bigint
                  check (amount_cents is null or abs(amount_cents) <= 10000000000),
  amount_sats   bigint
                  check (amount_sats is null or amount_sats between 0 and 2100000000000000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint holdings_amount_matches_kind check (
    (kind = 'btc' and amount_sats is not null and amount_cents is null)
    or (kind <> 'btc' and amount_cents is not null and amount_sats is null)
  )
);

comment on table public.holdings is 'Bezittingen die je zelf invult: rekeningen (eurocent) en bitcoin (satoshi).';

create index if not exists holdings_user_idx on public.holdings (user_id, kind);

drop trigger if exists holdings_set_updated_at on public.holdings;
create trigger holdings_set_updated_at
  before update on public.holdings
  for each row execute function public.set_updated_at();

alter table public.holdings enable row level security;
alter table public.holdings force row level security;

revoke all on public.holdings from anon;
grant select, insert, update, delete on public.holdings to authenticated;

drop policy if exists "holdings_select_own" on public.holdings;
create policy "holdings_select_own" on public.holdings
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "holdings_insert_own" on public.holdings;
create policy "holdings_insert_own" on public.holdings
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "holdings_update_own" on public.holdings;
create policy "holdings_update_own" on public.holdings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "holdings_delete_own" on public.holdings;
create policy "holdings_delete_own" on public.holdings
  for delete to authenticated using (user_id = (select auth.uid()));
