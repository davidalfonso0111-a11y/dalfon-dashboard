-- AB structured — langere notities bij trades (van 1000 naar 5000 tekens).
-- Uitvoeren in Supabase → SQL Editor (één keer).

alter table public.trades drop constraint if exists trades_note_check;
alter table public.trades
  add constraint trades_note_check
  check (note is null or char_length(note) <= 5000);
