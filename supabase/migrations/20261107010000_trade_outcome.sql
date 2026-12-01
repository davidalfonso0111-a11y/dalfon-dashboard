-- AB structured — trade-uitkomst: bij een verlies kies je SL (stop loss) of BE (breakeven).
-- Winst is altijd TP; exact 0 telt als BE. Uitvoeren in Supabase → SQL Editor (één keer).
-- Bestaande trades blijven werken: een verlies zonder keuze geldt als SL tot je het aanpast.

alter table public.trades
  add column if not exists breakeven boolean not null default false;

alter table public.trades drop constraint if exists trades_breakeven_check;
alter table public.trades add constraint trades_breakeven_check
  check (not breakeven or pnl_cents < 0);

comment on column public.trades.breakeven is 'true = een verlies dat jij als breakeven (BE) telt; anders is een verlies een SL.';
