-- Betalingen → Boekhouding: elke keer dat je een betaling aanvinkt, komt er een uitgave
-- in de boekhouding. payment_id koppelt die regel aan de betaling, zodat een eenmalige
-- betaling die je weer uitvinkt ook haar boekhoudregel terug verwijdert.
-- Veilig om opnieuw uit te voeren.

alter table public.ledger_entries add column if not exists payment_id uuid
  references public.payments (id) on delete set null;

create index if not exists ledger_entries_payment_idx
  on public.ledger_entries (payment_id) where payment_id is not null;

comment on column public.ledger_entries.payment_id is 'De betaling (Betalingen) waaruit deze uitgave automatisch kwam.';
