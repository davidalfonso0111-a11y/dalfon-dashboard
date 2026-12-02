-- Dalfon dashboard: eigen namen per soort inkomst + propfirm-payouts in dollar.
-- Eén keer uitvoeren in de Supabase SQL Editor. Veilig om opnieuw te draaien.

begin;

-- 1. Nieuwe categorieën: "Payouts" is voortaan alleen voor trading.
alter table public.ledger_entries drop constraint if exists ledger_entries_category_check;
alter table public.ledger_entries
  add constraint ledger_entries_category_check
  check (category in (
    'account', 'payout', 'clipping_payout', 'project_income', 'ai_income',
    'tools', 'advice', 'other'
  ));

-- Bestaande regels die als "payout" geboekt staan maar niet van trading komen, krijgen hun eigen naam.
update public.ledger_entries set category = 'clipping_payout'
  where category = 'payout' and source = 'clipping' and amount_cents > 0;
update public.ledger_entries set category = 'project_income'
  where category = 'payout' and source = 'projects' and amount_cents > 0;
update public.ledger_entries set category = 'ai_income'
  where category = 'payout' and source = 'ai' and amount_cents > 0;

-- 2. Propfirm-payouts: het oorspronkelijke bedrag in dollarcent (het euro-bedrag staat in amount_cents).
alter table public.ledger_entries add column if not exists amount_usd_cents bigint;
alter table public.ledger_entries drop constraint if exists ledger_entries_amount_usd_check;
alter table public.ledger_entries
  add constraint ledger_entries_amount_usd_check
  check (amount_usd_cents is null or (amount_usd_cents > 0 and amount_usd_cents <= 100000000));

-- 3. Spaarrekeningen als eigen soort bezit in Financiën.
alter table public.holdings drop constraint if exists holdings_kind_check;
alter table public.holdings
  add constraint holdings_kind_check check (kind in ('bank', 'savings', 'btc', 'other'));

commit;
