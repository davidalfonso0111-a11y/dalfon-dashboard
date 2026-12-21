-- Eén sluitende order kan meerdere deeltrades afsluiten op hetzelfde tijdstip (bijv. 7 MNQ in 4 trades).
-- De dubbele-meldingen-bescherming blijft: een identieke melding (zelfde tijden, prijzen, aantal) wordt geweigerd.
drop index if exists public.trades_auto_unique_idx;
create unique index trades_auto_unique_idx
  on public.trades (account, instrument, exit_time, entry_time, entry_price, exit_price, contracts)
  where source = 'auto';
