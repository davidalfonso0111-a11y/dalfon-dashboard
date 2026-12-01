-- AB structured — BE ook bij winstgevende trades (bv. +100 die eigenlijk een breakeven is).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261115010000_ledger.sql.

alter table public.trades drop constraint if exists trades_breakeven_check;
alter table public.trades add constraint trades_breakeven_check
  check (not breakeven or pnl_cents <> 0);

comment on column public.trades.breakeven is 'true = een winst of verlies dat jij als breakeven (BE) telt; anders TP (winst) of SL (verlies). Exact 0 is altijd BE.';
