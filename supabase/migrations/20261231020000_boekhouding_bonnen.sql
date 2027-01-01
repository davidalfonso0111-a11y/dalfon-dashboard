-- Nieuwe Boekhouding: bonnetjes, klant en betaalwijze per regel, ING-koppeling en functies voor Eunice.
-- Alleen toevoegingen. Eén keer uitvoeren in de Supabase SQL Editor; veilig om opnieuw te draaien.

begin;

-- 1. Nieuwe categorieën en de bron "work" (loon).
alter table public.ledger_entries drop constraint if exists ledger_entries_category_check;
alter table public.ledger_entries add constraint ledger_entries_category_check check (category in (
  'account', 'payout', 'clipping_payout', 'project_income', 'ai_income', 'salary',
  'tools', 'advice', 'food', 'transport', 'office', 'housing', 'leisure', 'other',
  'capital_in', 'capital_out', 'investment'));
alter table public.ledger_entries drop constraint if exists ledger_entries_source_check;
alter table public.ledger_entries add constraint ledger_entries_source_check
  check (source in ('trading', 'ai', 'clipping', 'projects', 'work', 'other'));

-- 2. Per regel: klant, betaalwijze en de bankbetaling die erbij hoort.
alter table public.ledger_entries add column if not exists client text;
alter table public.ledger_entries add column if not exists paid_with text;
alter table public.ledger_entries add column if not exists bank_ref text;
alter table public.ledger_entries drop constraint if exists ledger_entries_client_check;
alter table public.ledger_entries add constraint ledger_entries_client_check check (client is null or char_length(btrim(client)) between 1 and 80);
alter table public.ledger_entries drop constraint if exists ledger_entries_paid_with_check;
alter table public.ledger_entries add constraint ledger_entries_paid_with_check check (paid_with is null or paid_with in ('wise', 'ing', 'cash'));
alter table public.ledger_entries drop constraint if exists ledger_entries_bank_ref_check;
alter table public.ledger_entries add constraint ledger_entries_bank_ref_check check (bank_ref is null or char_length(bank_ref) between 1 and 200);
create unique index if not exists ledger_entries_bank_ref_idx on public.ledger_entries (user_id, bank_ref) where bank_ref is not null;

-- 3. Bonnetjes.
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ledger_entry_id uuid references public.ledger_entries (id) on delete set null,
  image_path text check (char_length(image_path) <= 300),
  merchant text not null check (char_length(btrim(merchant)) between 1 and 80),
  receipt_date date not null,
  total_cents bigint not null check (total_cents between 1 and 100000000),
  vat_cents bigint check (vat_cents between 0 and 100000000),
  category text not null default 'other',
  paid_with text check (paid_with in ('wise', 'ing', 'cash')),
  status text not null default 'booked' check (status in ('check', 'booked')),
  check_reason text check (char_length(check_reason) <= 200),
  origin text not null default 'dashboard' check (origin in ('dashboard', 'telegram')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists receipts_user_idx on public.receipts (user_id, receipt_date desc);
create index if not exists receipts_entry_idx on public.receipts (ledger_entry_id);

-- 4. Bankkoppeling (ING via Enable Banking): alleen de sessie en de rekeningen, nooit een wachtwoord.
create table if not exists public.bank_links (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null default 'ing' check (provider in ('ing')),
  session_id text not null,
  accounts jsonb not null default '[]',
  valid_until timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.receipts enable row level security;
alter table public.receipts force row level security;
revoke all on public.receipts from anon, authenticated;
grant select, insert, update, delete on public.receipts to authenticated;
drop policy if exists receipts_own on public.receipts;
create policy receipts_own on public.receipts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists mfa_vereist on public.receipts;
create policy mfa_vereist on public.receipts as restrictive for all to authenticated
  using ((select public.mfa_in_orde())) with check ((select public.mfa_in_orde()));
alter table public.bank_links enable row level security;
alter table public.bank_links force row level security;
revoke all on public.bank_links from anon, authenticated;
grant select, insert, update, delete on public.bank_links to authenticated;
drop policy if exists bank_links_own on public.bank_links;
create policy bank_links_own on public.bank_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists mfa_vereist on public.bank_links;
create policy mfa_vereist on public.bank_links as restrictive for all to authenticated
  using ((select public.mfa_in_orde())) with check ((select public.mfa_in_orde()));
grant select, insert, update, delete on public.receipts to service_role;
grant select on public.bank_links to service_role;
drop trigger if exists receipts_set_updated_at on public.receipts;
create trigger receipts_set_updated_at before update on public.receipts for each row execute function public.set_updated_at();

-- 5. Privé-opslag voor de foto's: <user_id>/<receipt_id>.<jpg|png|webp|pdf>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
drop policy if exists "receipts_files_own" on storage.objects;
create policy "receipts_files_own" on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 6. Eunice: één functie voor de hele Boekhouding. Alleen service_role.
-- Acties: bon, bon_foto, bevestig, weggooien, regel, wijzigen, verwijderen, overzicht, zoek, zonder_bon, nakijken.
create or replace function public.bot_boekhouding(p_user uuid, p_actie text, p_id text default null, p_data jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d jsonb := coalesce(p_data, '{}'::jsonb);
  vandaag date := (now() at time zone 'Europe/Brussels')::date;
  v_datum date; v_cents bigint; v_btw bigint; v_winkel text; v_cat text; v_bron text; v_klant text; v_betaald text;
  v_reden text; r public.receipts; e public.ledger_entries; v_voor jsonb; v_van date; v_tot date;
begin
  v_datum := coalesce((d->>'datum')::date, vandaag);
  v_cents := round((d->>'bedrag_euro')::numeric * 100)::bigint;
  v_btw := round((d->>'btw_euro')::numeric * 100)::bigint;
  v_betaald := lower(d->>'betaald_met');
  v_klant := nullif(btrim(d->>'klant'), '');

  if p_actie = 'bon' then
    v_winkel := left(btrim(d->>'winkel'), 80);
    if coalesce(v_winkel, '') = '' or coalesce(v_cents, 0) = 0 then raise exception 'Geef winkel en bedrag_euro'; end if;
    v_cents := abs(v_cents);
    v_cat := coalesce(d->>'categorie', 'other');
    v_reden := nullif(btrim(d->>'twijfel'), '');
    if exists (select 1 from public.receipts x where x.user_id = p_user and x.receipt_date = v_datum and x.total_cents = v_cents and lower(x.merchant) = lower(v_winkel)) then
      v_reden := 'Mogelijk dubbel: deze winkel, datum en dit bedrag staan er al in.';
    end if;
    insert into public.receipts (user_id, merchant, receipt_date, total_cents, vat_cents, category, paid_with, status, check_reason, origin)
      values (p_user, v_winkel, v_datum, v_cents, v_btw, v_cat, v_betaald, case when v_reden is null then 'booked' else 'check' end, left(v_reden, 200), 'telegram')
      returning * into r;
    if v_reden is null then
      insert into public.ledger_entries (user_id, entry_date, entry_month, amount_cents, category, source, paid_with, description)
        values (p_user, v_datum, date_trunc('month', v_datum)::date, -v_cents, v_cat, 'other', v_betaald, v_winkel) returning * into e;
      update public.receipts set ledger_entry_id = e.id where id = r.id;
      insert into public.bot_log (user_id, actie, tabel, row_id) values (p_user, 'toevoegen', 'ledger_entries', e.id::text);
    end if;
    return jsonb_build_object('receipt_id', r.id, 'regel_id', e.id, 'status', r.status, 'twijfel', v_reden,
      'foto_pad', p_user::text || '/' || r.id::text || '.jpg');
  end if;

  if p_actie in ('bon_foto', 'bevestig', 'weggooien') then
    select * into r from public.receipts where id::text = p_id and user_id = p_user for update;
    if not found then raise exception 'Bon niet gevonden'; end if;
    if p_actie = 'bon_foto' then
      if split_part(d->>'foto_pad', '/', 1) <> p_user::text then raise exception 'Ongeldig foto_pad'; end if;
      update public.receipts set image_path = d->>'foto_pad' where id = r.id;
      return jsonb_build_object('receipt_id', r.id, 'foto', true);
    end if;
    if r.status <> 'check' then raise exception 'Deze bon is al geboekt'; end if;
    if p_actie = 'weggooien' then
      delete from public.receipts where id = r.id;
      return jsonb_build_object('weggegooid', r.merchant);
    end if;
    v_datum := coalesce((d->>'datum')::date, r.receipt_date);
    v_cents := coalesce(abs(v_cents), r.total_cents);
    insert into public.ledger_entries (user_id, entry_date, entry_month, amount_cents, category, source, paid_with, description)
      values (p_user, v_datum, date_trunc('month', v_datum)::date, -v_cents, coalesce(d->>'categorie', r.category), 'other',
        coalesce(v_betaald, r.paid_with), left(coalesce(nullif(btrim(d->>'winkel'), ''), r.merchant), 120)) returning * into e;
    update public.receipts set ledger_entry_id = e.id, status = 'booked', check_reason = null, receipt_date = v_datum,
      total_cents = v_cents, paid_with = e.paid_with where id = r.id;
    insert into public.bot_log (user_id, actie, tabel, row_id) values (p_user, 'toevoegen', 'ledger_entries', e.id::text);
    return jsonb_build_object('geboekt', e.description, 'regel_id', e.id);
  end if;

  if p_actie = 'regel' then
    -- bedrag_euro: positief = ontvangen, negatief = uitgegeven. bron: work, trading, projects, clipping, ai, other.
    if coalesce(v_cents, 0) = 0 or coalesce(btrim(d->>'omschrijving'), '') = '' then raise exception 'Geef omschrijving en bedrag_euro'; end if;
    v_bron := coalesce(d->>'bron', case when v_klant is null then 'other' else 'projects' end);
    v_cat := coalesce(d->>'categorie', case when v_cents < 0 then 'other' else case v_bron
      when 'work' then 'salary' when 'trading' then 'payout' when 'projects' then 'project_income'
      when 'clipping' then 'clipping_payout' when 'ai' then 'ai_income' else 'other' end end);
    insert into public.ledger_entries (user_id, entry_date, entry_month, amount_cents, category, source, client, paid_with, description)
      values (p_user, v_datum, date_trunc('month', v_datum)::date, v_cents, v_cat, v_bron, v_klant, v_betaald, left(btrim(d->>'omschrijving'), 120))
      returning * into e;
    insert into public.bot_log (user_id, actie, tabel, row_id) values (p_user, 'toevoegen', 'ledger_entries', e.id::text);
    return to_jsonb(e) - 'user_id';
  end if;

  if p_actie in ('wijzigen', 'verwijderen') then
    select * into e from public.ledger_entries where id::text = p_id and user_id = p_user for update;
    if not found then raise exception 'Regel niet gevonden'; end if;
    v_voor := to_jsonb(e);
    if p_actie = 'verwijderen' then
      delete from public.ledger_entries where id = e.id;
    else
      v_datum := coalesce((d->>'datum')::date, e.entry_date);
      update public.ledger_entries set entry_date = v_datum, entry_month = date_trunc('month', v_datum)::date,
        amount_cents = coalesce(v_cents, amount_cents), category = coalesce(d->>'categorie', category),
        source = coalesce(d->>'bron', source), client = case when d ? 'klant' then v_klant else client end,
        paid_with = coalesce(v_betaald, paid_with), description = coalesce(left(nullif(btrim(d->>'omschrijving'), ''), 120), description)
        where id = e.id returning * into e;
    end if;
    insert into public.bot_log (user_id, actie, tabel, row_id, voor) values (p_user, p_actie, 'ledger_entries', p_id, v_voor);
    return jsonb_build_object(case when p_actie = 'verwijderen' then 'verwijderd' else 'gewijzigd' end, to_jsonb(e) - 'user_id');
  end if;

  v_van := coalesce((d->>'van')::date, date_trunc('month', vandaag)::date);
  v_tot := coalesce((d->>'tot')::date, vandaag);

  if p_actie = 'overzicht' then
    return (with x as (select * from public.ledger_entries where user_id = p_user and entry_date between v_van and v_tot),
      y as (select * from x where category not in ('capital_in', 'capital_out', 'investment'))
      select jsonb_build_object('van', v_van, 'tot', v_tot,
        'ontvangen_euro', (select round(coalesce(sum(amount_cents) filter (where amount_cents > 0), 0) / 100.0, 2) from y),
        'uitgegeven_euro', (select round(coalesce(-sum(amount_cents) filter (where amount_cents < 0), 0) / 100.0, 2) from y),
        'ontvangen_per_maand_en_bron', (select coalesce(jsonb_agg(z), '[]') from (select to_char(entry_month, 'YYYY-MM') as maand, source as bron, client as klant,
          round(sum(amount_cents) / 100.0, 2) as euro from y where amount_cents > 0 group by 1, 2, 3 order by 1, 2, 3) z),
        'uitgaven_per_categorie', (select coalesce(jsonb_agg(z), '[]') from (select category as categorie, round(-sum(amount_cents) / 100.0, 2) as euro
          from y where amount_cents < 0 group by 1 order by 2 desc) z),
        'let_op', 'Gerekend met wat in de Boekhouding geboekt is. Bankbetalingen die nog niet geboekt zijn, zie je in het dashboard.'));
  end if;

  if p_actie = 'zoek' then
    return (select coalesce(jsonb_agg(z), '[]') from (select id, entry_date as datum, description as omschrijving, round(amount_cents / 100.0, 2) as euro,
      category as categorie, source as bron, client as klant, paid_with as betaald_met from public.ledger_entries
      where user_id = p_user and entry_date between coalesce((d->>'van')::date, date '2000-01-01') and v_tot
        and (d->>'tekst' is null or strpos(lower(description || ' ' || coalesce(client, '')), lower(d->>'tekst')) > 0)
      order by entry_date desc, created_at desc limit 30) z);
  end if;

  if p_actie = 'zonder_bon' then
    return (select coalesce(jsonb_agg(z), '[]') from (select l.id, l.entry_date as datum, l.description as omschrijving, round(-l.amount_cents / 100.0, 2) as euro
      from public.ledger_entries l where l.user_id = p_user and l.amount_cents < 0 and l.entry_date between v_van and v_tot
        and l.category not in ('capital_out', 'investment') and not exists (select 1 from public.receipts x where x.ledger_entry_id = l.id)
      order by l.entry_date desc limit 50) z);
  end if;

  if p_actie = 'nakijken' then
    return (select coalesce(jsonb_agg(z), '[]') from (select id as receipt_id, merchant as winkel, receipt_date as datum, round(total_cents / 100.0, 2) as euro,
      check_reason as twijfel from public.receipts where user_id = p_user and status = 'check' order by created_at) z);
  end if;

  raise exception 'Onbekende actie';
end $$;
revoke all on function public.bot_boekhouding(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.bot_boekhouding(uuid, text, text, jsonb) to service_role;

-- 7. De oude samenvatting telt eigen geld en investeringen niet meer als inkomst of uitgave.
do $$
begin
  if to_regprocedure('public.bot_finance_summary(uuid,date,date)') is not null then
    execute replace(pg_get_functiondef(to_regprocedure('public.bot_finance_summary(uuid,date,date)')),
      'where user_id = p_user and entry_date between p_from and p_to
  )', 'where user_id = p_user and entry_date between p_from and p_to and category not in (''capital_in'', ''capital_out'', ''investment'')
  )');
  end if;
end $$;

commit;
