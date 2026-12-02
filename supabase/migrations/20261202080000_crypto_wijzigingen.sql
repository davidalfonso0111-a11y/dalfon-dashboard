-- Crypto-wijzigingen: elke keer dat je een BTC-bedrag in Financiën aanpast (erbij of eraf),
-- komt er automatisch een regel bij. De Boekhouding toont ze naast je Wise-transacties.
-- Uitvoeren in Supabase → SQL Editor (één keer). Veilig om opnieuw te draaien: wist geen gegevens.

create table if not exists public.crypto_changes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  -- Mag leeg worden als je het bezit later verwijdert; de naam blijft bewaard.
  holding_id    uuid references public.holdings (id) on delete set null,
  holding_name  text not null check (char_length(holding_name) between 1 and 60),
  -- Verschil in satoshi: positief = erbij, negatief = eraf.
  delta_sats    bigint not null check (delta_sats <> 0 and abs(delta_sats) <= 2100000000000000),
  -- BTC-koers in euro op dat moment (door de app ingevuld); leeg = koers van nu gebruiken.
  price_eur     numeric(14, 2) check (price_eur is null or (price_eur > 0 and price_eur < 100000000)),
  -- Beginsaldo bij het invoeren van deze tabel: telt niet als inkomst.
  is_start      boolean not null default false,
  changed_at    timestamptz not null default now()
);

comment on table public.crypto_changes is 'Automatisch logboek van wijzigingen in je BTC-bezit (in satoshi).';

create index if not exists crypto_changes_user_idx on public.crypto_changes (user_id, changed_at desc);

alter table public.crypto_changes enable row level security;
alter table public.crypto_changes force row level security;

revoke all on public.crypto_changes from anon;
-- Lezen en de koers invullen; regels maken doet alleen de trigger hieronder.
grant select, update (price_eur) on public.crypto_changes to authenticated;

drop policy if exists "crypto_changes_select_own" on public.crypto_changes;
create policy "crypto_changes_select_own" on public.crypto_changes
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "crypto_changes_update_own" on public.crypto_changes;
create policy "crypto_changes_update_own" on public.crypto_changes
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Trigger: bij elke wijziging van een BTC-bedrag het verschil wegschrijven.
-- Een nieuw BTC-bezit toevoegen = je bestaande BTC registreren (beginsaldo, geen inkomst).
-- Een bezit verwijderen = het weghalen uit het dashboard, geen verkoop: dat wordt niet gelogd.
create or replace function public.holdings_log_crypto_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_sats bigint := 0;
  new_sats bigint := 0;
begin
  if new.kind <> 'btc' and (tg_op = 'INSERT' or old.kind <> 'btc') then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.kind = 'btc' then
    old_sats := coalesce(old.amount_sats, 0);
  end if;
  if new.kind = 'btc' then
    new_sats := coalesce(new.amount_sats, 0);
  end if;
  if new_sats = old_sats then
    return null;
  end if;

  insert into public.crypto_changes (user_id, holding_id, holding_name, delta_sats, is_start)
  values (new.user_id, new.id, left(new.name, 60), new_sats - old_sats, tg_op = 'INSERT');
  return null;
end;
$$;

revoke all on function public.holdings_log_crypto_change() from public, anon, authenticated;

drop trigger if exists holdings_log_crypto_change on public.holdings;
create trigger holdings_log_crypto_change
  after insert or update on public.holdings
  for each row execute function public.holdings_log_crypto_change();

-- Startpunt: je huidige BTC-bezit één keer als beginsaldo vastleggen (alleen als er nog niets is).
insert into public.crypto_changes (user_id, holding_id, holding_name, delta_sats, is_start, changed_at)
select h.user_id, h.id, h.name, h.amount_sats, true, h.updated_at
  from public.holdings h
 where h.kind = 'btc'
   and coalesce(h.amount_sats, 0) <> 0
   and not exists (select 1 from public.crypto_changes c where c.holding_id = h.id);
