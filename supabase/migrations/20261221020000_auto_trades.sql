-- AB structured — automatische trades vanuit NinjaTrader (via de trading-coach in n8n).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261221010000_leads.sql.
--
-- Automatische trades staan in dezelfde tabel als je handmatige trades, zodat kalender,
-- totalen, export en afbeeldingen meteen werken. Het verschil: ze komen alleen van de server
-- (service-sleutel van de coach). Als ingelogde gebruiker kun je ze niet aanmaken, niet
-- verwijderen en het resultaat niet wijzigen. Alleen een notitie en afbeeldingen mogen erbij.

alter table public.trades
  add column if not exists source text not null default 'manual'
    check (source in ('manual', 'auto')),
  add column if not exists account text check (account is null or char_length(account) <= 80),
  add column if not exists instrument text check (instrument is null or char_length(instrument) <= 60),
  add column if not exists direction text check (direction is null or direction in ('long', 'short')),
  add column if not exists contracts integer check (contracts is null or contracts > 0),
  add column if not exists entry_time timestamptz,
  add column if not exists exit_time timestamptz,
  add column if not exists duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  add column if not exists entry_price numeric,
  add column if not exists exit_price numeric,
  add column if not exists capital_usd numeric,
  add column if not exists be_threshold_usd numeric,
  add column if not exists in_window boolean,
  add column if not exists forced_close boolean,
  add column if not exists announced boolean;

comment on column public.trades.source is 'manual = zelf ingevoerd, auto = automatisch gelogd uit NinjaTrader (alleen server kan schrijven).';
comment on table public.trades is 'Trades: handmatig ingevoerd of automatisch gelogd. Meerdere per dag mogelijk.';

-- Dezelfde automatische trade kan nooit twee keer binnenkomen.
create unique index if not exists trades_auto_unique_idx
  on public.trades (account, instrument, exit_time)
  where source = 'auto';

-- Als ingelogde gebruiker mag je alleen handmatige trades aanmaken.
drop policy if exists "trades_insert_own" on public.trades;
create policy "trades_insert_own" on public.trades
  for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'manual');

-- Beveiliging tegen aanpassen: geldt voor ingelogde gebruikers, niet voor de server-sleutel.
create or replace function public.guard_auto_trades()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  rol text := coalesce(auth.role(), '');
begin
  if rol not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if new.source <> 'manual' then
      raise exception 'Automatische trades kunnen alleen door de coach worden toegevoegd.';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.source = 'auto' then
      raise exception 'Een automatische trade kan niet worden verwijderd.';
    end if;
    return old;
  end if;

  -- UPDATE
  if old.source = 'auto' or new.source <> old.source then
    if (to_jsonb(new) - 'note' - 'updated_at') is distinct from (to_jsonb(old) - 'note' - 'updated_at') then
      raise exception 'Een automatische trade kan niet worden gewijzigd, alleen de notitie en de afbeeldingen.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trades_guard_auto on public.trades;
create trigger trades_guard_auto
  before insert or update or delete on public.trades
  for each row execute function public.guard_auto_trades();
