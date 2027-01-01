-- Eunice helpt met geld: schulden met deadlines, spaardoelen en maandbudgetten.
-- Alleen bijhouden, rekenen en herinneren. Er wordt nooit geld overgemaakt.
-- Alleen toevoegingen: het dashboard blijft gewoon werken. Bedragen in eurocent. Veilig om opnieuw te draaien.

begin;

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  total_cents bigint not null check (total_cents between 1 and 1000000000),
  paid_cents bigint not null default 0 check (paid_cents >= 0),
  due_date date,
  -- Afgesproken afbetaling per maand, en op welke dag.
  monthly_cents bigint check (monthly_cents > 0),
  monthly_day smallint check (monthly_day between 1 and 31),
  interest_pct numeric(5, 2) check (interest_pct between 0 and 100),
  -- Hoe dringend volgens jou. Leeg = Eunice leidt het af uit de deadline.
  urgency text check (urgency in ('hoog', 'normaal', 'laag')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (paid_cents <= total_cents)
);
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  target_cents bigint check (target_cents between 1 and 1000000000),
  saved_cents bigint not null default 0 check (saved_cents >= 0),
  due_date date,
  monthly_cents bigint check (monthly_cents > 0),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  month_cents bigint not null check (month_cents between 1 and 1000000000),
  -- Uitgaven in deze categorie van de boekhouding tellen vanzelf mee. Leeg = alleen uitgaven met budget_id.
  category text check (category in ('tools', 'advice', 'food', 'transport', 'office', 'housing', 'leisure', 'other')),
  -- Laatste waarschuwing (80 of 100 procent), zodat ze maar één keer per maand komt.
  warned_month date,
  warned_level smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists budgets_user_category_idx on public.budgets (user_id, category) where category is not null;
create unique index if not exists budgets_user_name_idx on public.budgets (user_id, lower(btrim(name)));
create index if not exists debts_user_idx on public.debts (user_id);
create index if not exists savings_goals_user_idx on public.savings_goals (user_id);

-- Een uitgave in de boekhouding kan bij een budget horen.
alter table public.ledger_entries add column if not exists budget_id uuid references public.budgets (id) on delete set null;
create index if not exists ledger_entries_budget_idx on public.ledger_entries (budget_id, entry_date) where budget_id is not null;

do $$
declare t text;
begin
  foreach t in array array['debts', 'savings_goals', 'budgets'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists mfa_vereist on public.%I', t);
    execute format('create policy mfa_vereist on public.%I as restrictive for all to authenticated using ((select public.mfa_in_orde())) with check ((select public.mfa_in_orde()))', t);
  end loop;
end $$;

alter table public.debts enable row level security;
drop policy if exists debts_select_own on public.debts;
create policy debts_select_own on public.debts for select to authenticated using (user_id = (select auth.uid()));
alter table public.savings_goals enable row level security;
drop policy if exists savings_goals_select_own on public.savings_goals;
create policy savings_goals_select_own on public.savings_goals for select to authenticated using (user_id = (select auth.uid()));
alter table public.budgets enable row level security;
drop policy if exists budgets_select_own on public.budgets;
create policy budgets_select_own on public.budgets for select to authenticated using (user_id = (select auth.uid()));

-- Acties: lees, opslaan, aflossen, sparen, verwijderen, herinneringen, gemeld.
-- Wijzigingen komen in bot_log, zodat bot_dashboard('herstel') ze kan terugdraaien.
create or replace function public.bot_geld(
  p_user uuid, p_actie text, p_soort text default null, p_id text default null, p_data jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  vandaag date := (now() at time zone 'Europe/Brussels')::date;
  maand date := date_trunc('month', now() at time zone 'Europe/Brussels')::date;
  vorige date := (date_trunc('month', now() at time zone 'Europe/Brussels') - interval '3 months')::date;
  tabel text := case p_soort when 'schuld' then 'debts' when 'spaardoel' then 'savings_goals' when 'budget' then 'budgets' end;
  velden jsonb := case p_soort
    when 'schuld' then '{"naam":"name","totaal_euro":"total_cents","betaald_euro":"paid_cents","deadline":"due_date","per_maand_euro":"monthly_cents","dag_van_maand":"monthly_day","intrest_procent":"interest_pct","dringend":"urgency","notitie":"note"}'
    when 'spaardoel' then '{"naam":"name","doel_euro":"target_cents","gespaard_euro":"saved_cents","deadline":"due_date","per_maand_euro":"monthly_cents","notitie":"note"}'
    when 'budget' then '{"naam":"name","maximum_per_maand_euro":"month_cents","categorie":"category"}' end::jsonb;
  v_schulden jsonb; v_sparen jsonb; v_budgetten jsonb; v_vast jsonb; v_uit jsonb := '{}';
  v_inkomen bigint; v_maanden int; v_vast_m bigint; v_schuld_m bigint; v_spaar_m bigint; v_budget_m bigint;
  k text; w jsonb; cols text; v_voor jsonb; v_na jsonb; bedrag bigint; ledger_id uuid;
begin
  if p_actie in ('lees', 'herinneringen') then
    with d as (
      select t.*, total_cents - paid_cents as rest, due_date - vandaag as dagen,
        case when due_date is null then monthly_cents
          else least(total_cents - paid_cents, greatest(ceil((total_cents - paid_cents) / greatest(1, round((due_date - vandaag) / 30.44)))::bigint, coalesce(monthly_cents, 0))) end as nodig,
        -- Een deadline binnen 14 dagen (of voorbij) is altijd dringend, ook als er zelf iets anders gekozen is.
        case when due_date <= vandaag + 14 then 'hoog' when urgency is not null then urgency
          when due_date > vandaag + 45 then 'laag' else 'normaal' end as dringend
      from public.debts t where user_id = p_user)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'naam', name, 'totaal_euro', round(total_cents / 100.0, 2),
        'betaald_euro', round(paid_cents / 100.0, 2), 'nog_te_betalen_euro', round(rest / 100.0, 2), 'deadline', due_date, 'dagen_tot_deadline', dagen,
        'dringend', case when rest > 0 then dringend end, 'te_laat', coalesce(dagen < 0 and rest > 0, false), 'afgelost', rest = 0, 'afspraak_per_maand_euro', round(monthly_cents / 100.0, 2), 'dag_van_maand', monthly_day,
        'nodig_per_maand_euro', case when rest > 0 then round(nodig / 100.0, 2) end, 'intrest_procent_per_jaar', interest_pct,
        'intrest_per_maand_ongeveer_euro', round(rest * interest_pct / 120000, 2), 'notitie', note)
        order by rest = 0, array_position(array['hoog', 'normaal', 'laag'], dringend), due_date nulls last, interest_pct desc nulls last), '[]'),
      coalesce(sum(nodig) filter (where rest > 0), 0)
      into v_schulden, v_schuld_m from d;

    with s as (
      select t.*, case when target_cents is not null then greatest(target_cents - saved_cents, 0) end as rest,
        case when target_cents <= saved_cents then 0 when due_date is null or target_cents is null then monthly_cents
          else ceil((target_cents - saved_cents) / greatest(1, round((due_date - vandaag) / 30.44)))::bigint end as nodig
      from public.savings_goals t where user_id = p_user)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'naam', name, 'doel_euro', round(target_cents / 100.0, 2), 'gespaard_euro', round(saved_cents / 100.0, 2),
        'nog_te_sparen_euro', round(rest / 100.0, 2), 'deadline', due_date, 'afspraak_per_maand_euro', round(monthly_cents / 100.0, 2),
        'nodig_per_maand_euro', round(nodig / 100.0, 2), 'notitie', note) order by due_date nulls last, name), '[]'), coalesce(sum(nodig), 0)
      into v_sparen, v_spaar_m from s;

    with b as (
      select t.*, coalesce((select -sum(l.amount_cents) from public.ledger_entries l where l.user_id = p_user and l.entry_month = maand
        and (l.budget_id = t.id or l.budget_id is null and l.amount_cents < 0 and l.category = t.category)), 0) as op
      from public.budgets t where user_id = p_user)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'naam', name, 'categorie', category, 'maximum_per_maand_euro', round(month_cents / 100.0, 2), 'uitgegeven_deze_maand_euro', round(op / 100.0, 2),
        'nog_over_euro', round((month_cents - op) / 100.0, 2), 'procent', round(op * 100.0 / month_cents),
        'waarschuwing', case when op >= month_cents then 100 when op * 100 >= month_cents * 80 then 80 end,
        'al_gemeld', case when warned_month = maand then warned_level end) order by name), '[]'), coalesce(sum(month_cents), 0)
      into v_budgetten, v_budget_m from b;
  end if;

  if p_actie = 'lees' then
    -- Herhalende betalingen blijven open staan met hun volgende datum, ook al zijn ze ooit betaald.
    select coalesce(jsonb_agg(jsonb_build_object('naam', name, 'euro', round(amount_cents / 100.0, 2), 'datum', due_date, 'herhaling', repeat) order by due_date)
        filter (where due_date <= vandaag + 31), '[]'),
      coalesce(sum(case repeat when 'monthly' then amount_cents when 'yearly' then amount_cents / 12 end), 0)
      into v_vast, v_vast_m from public.payments where user_id = p_user and (paid_at is null or repeat <> 'none');
    select coalesce(sum(amount_cents), 0), count(distinct entry_month) into v_inkomen, v_maanden
      from public.ledger_entries where user_id = p_user and amount_cents > 0 and entry_month >= vorige and entry_month < maand
      -- Eigen geld en investeringen zijn geen inkomen of uitgave.
      and category not in ('capital_in', 'capital_out', 'investment');
    if v_maanden > 0 then v_inkomen := v_inkomen / 3; end if;
    return jsonb_build_object('vandaag', vandaag, 'schulden', v_schulden, 'spaardoelen', v_sparen, 'budgetten', v_budgetten, 'betalingen_komende_31_dagen', v_vast,
      'per_maand', jsonb_build_object(
        'inkomen_gemiddeld_euro', case when v_maanden > 0 then round(v_inkomen / 100.0, 2) end,
        'maanden_met_inkomen_van_laatste_3', v_maanden,
        'vaste_betalingen_euro', round(v_vast_m / 100.0, 2), 'schulden_nodig_euro', round(v_schuld_m / 100.0, 2),
        'budgetten_euro', round(v_budget_m / 100.0, 2), 'sparen_nodig_euro', round(v_spaar_m / 100.0, 2),
        'over_voor_sparen_euro', case when v_maanden > 0 then round((v_inkomen - v_vast_m - v_schuld_m - v_budget_m) / 100.0, 2) end),
      'deze_maand', (select jsonb_build_object('inkomsten_euro', round(coalesce(sum(amount_cents) filter (where amount_cents > 0), 0) / 100.0, 2),
          'uitgaven_euro', round(coalesce(-sum(amount_cents) filter (where amount_cents < 0), 0) / 100.0, 2))
        from public.ledger_entries where user_id = p_user and entry_month = maand and category not in ('capital_in', 'capital_out', 'investment')),
      'let_op', 'Gerekend met wat in Boekhouding en Betalingen staat. Wise en ING zitten hier niet automatisch in. Intrest is niet bij het restbedrag geteld.');
  end if;

  if p_actie = 'herinneringen' then
    return jsonb_build_object(
      'schulden', (select coalesce(jsonb_agg(x || jsonb_build_object('reden', reden)), '[]') from (
        select x, case
          when (x->>'dagen_tot_deadline')::int in (14, 7, 3, 1, 0) then 'deadline'
          when (x->>'dagen_tot_deadline')::int = -1 or (x->>'dagen_tot_deadline')::int < 0 and (x->>'dagen_tot_deadline')::int % 7 = 0 then 'te_laat'
          -- Twee dagen voor de afgesproken dag. Dag 31 wordt de laatste dag in een kortere maand.
          when (x->>'dag_van_maand') is not null and (x->>'afspraak_per_maand_euro') is not null and extract(day from vandaag + 2)::int =
            least((x->>'dag_van_maand')::int, extract(day from date_trunc('month', vandaag + 2) + interval '1 month' - interval '1 day')::int) then 'maandbedrag' end as reden
        from jsonb_array_elements(v_schulden) x where not (x->>'afgelost')::boolean) y where reden is not null),
      'budgetten', (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(v_budgetten) x
        where (x->>'waarschuwing')::int > coalesce((x->>'al_gemeld')::int, 0)),
      'sparen', case when vandaag = maand then (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(v_sparen) x
        where (x->>'nodig_per_maand_euro')::numeric > 0) else '[]' end);
  end if;

  if p_actie = 'gemeld' then
    update public.budgets b set warned_month = maand, warned_level = (x->>'waarschuwing')::int
      from jsonb_array_elements(coalesce(p_data->'budgetten', '[]')) x where b.id::text = x->>'id' and b.user_id = p_user;
    return '{"ok":true}';
  end if;

  if tabel is null then raise exception 'Kies als soort: schuld, spaardoel of budget'; end if;
  if p_actie = 'opslaan' and p_id is null then
    v_voor := null;
  else
    execute format('select to_jsonb(t) from public.%I t where t.id::text = $1 and t.user_id = $2 for update', tabel) into v_voor using p_id, p_user;
    if v_voor is null then raise exception 'Niet gevonden'; end if;
  end if;

  if p_actie = 'opslaan' then
    for k, w in select * from jsonb_each(coalesce(p_data, '{}')) loop
      if not velden ? k then raise exception 'Onbekend veld: %', k; end if;
      if k like '%_euro' and jsonb_typeof(w) <> 'null' then w := to_jsonb(round((w #>> '{}')::numeric * 100)::bigint); end if;
      v_uit := v_uit || jsonb_build_object(velden->>k, w);
    end loop;
    if v_uit = '{}' then raise exception 'Geen velden meegegeven'; end if;
    select string_agg(quote_ident(x), ',') into cols from jsonb_object_keys(v_uit) x;
    if v_voor is null then
      if exists (select 1 from public.debts where p_soort = 'schuld' and user_id = p_user and lower(btrim(name)) = lower(btrim(v_uit->>'name')) and paid_cents < total_cents)
        or exists (select 1 from public.savings_goals where p_soort = 'spaardoel' and user_id = p_user and lower(btrim(name)) = lower(btrim(v_uit->>'name')))
        or exists (select 1 from public.budgets where p_soort = 'budget' and user_id = p_user and lower(btrim(name)) = lower(btrim(v_uit->>'name')))
      then raise exception 'Bestaat al. Wijzig het met het id, of kies een andere naam'; end if;
      execute format('insert into public.%I as t (user_id, %s) select $2, %s from jsonb_populate_record(null::public.%I, $1) returning to_jsonb(t)', tabel, cols, cols, tabel)
        into v_na using v_uit, p_user;
    else
      execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(t, $1)) where t.id::text = $2 and t.user_id = $3 returning to_jsonb(t)', tabel, cols, cols)
        into v_na using v_uit, p_id, p_user;
    end if;
    insert into public.bot_log (user_id, actie, tabel, row_id, voor)
      values (p_user, case when v_voor is null then 'toevoegen' else 'wijzigen' end, tabel, v_na->>'id', v_voor);

  elsif p_actie = 'verwijderen' then
    execute format('delete from public.%I where id::text = $1 and user_id = $2', tabel) using p_id, p_user;
    insert into public.bot_log (user_id, actie, tabel, row_id, voor) values (p_user, 'verwijderen', tabel, p_id, v_voor);
    return jsonb_build_object('verwijderd', v_voor->>'name');

  elsif (p_actie = 'aflossen' and p_soort = 'schuld') or (p_actie = 'sparen' and p_soort = 'spaardoel') then
    bedrag := round((p_data->>'bedrag_euro')::numeric * 100)::bigint;
    if bedrag is null or bedrag = 0 then raise exception 'Geef een bedrag'; end if;
    -- Een herhaalde oproep van de bot mag niet dubbel tellen.
    if exists (select 1 from public.bot_log l where l.user_id = p_user and l.row_id = p_id and l.hersteld_at is null
        and l.at > now() - interval '1 minute' and l.extra->>'bedrag' = bedrag::text) then
      raise exception 'Dit bedrag is net al genoteerd';
    end if;
    if p_soort = 'schuld' then
      if bedrag < 0 then raise exception 'Een aflossing is een positief bedrag'; end if;
      if bedrag > (v_voor->>'total_cents')::bigint - (v_voor->>'paid_cents')::bigint then
        raise exception 'Dat is meer dan er nog openstaat (% euro)', round(((v_voor->>'total_cents')::bigint - (v_voor->>'paid_cents')::bigint) / 100.0, 2);
      end if;
      update public.debts set paid_cents = paid_cents + bedrag where id::text = p_id returning to_jsonb(debts) into v_na;
      insert into public.ledger_entries (user_id, entry_date, entry_month, amount_cents, category, source, description)
        values (p_user, vandaag, maand, -bedrag, 'other', 'other', 'Schuld afgelost: ' || btrim(v_voor->>'name')) returning id into ledger_id;
      -- Als 'betaald' gelogd, dan haalt herstel ook de boeking weer weg.
      insert into public.bot_log (user_id, actie, tabel, row_id, voor, extra)
        values (p_user, 'betaald', tabel, p_id, v_voor, jsonb_build_object('ledger_id', ledger_id, 'bedrag', bedrag));
    else
      if (v_voor->>'saved_cents')::bigint + bedrag < 0 then raise exception 'Zoveel staat er niet in dit spaardoel'; end if;
      update public.savings_goals set saved_cents = saved_cents + bedrag where id::text = p_id returning to_jsonb(savings_goals) into v_na;
      insert into public.bot_log (user_id, actie, tabel, row_id, voor, extra)
        values (p_user, 'wijzigen', tabel, p_id, v_voor, jsonb_build_object('bedrag', bedrag));
    end if;
  else
    raise exception 'Onbekende actie';
  end if;

  -- Antwoord in dezelfde woorden en in euro.
  select jsonb_object_agg(v.key, case when v.key like '%_euro' then to_jsonb(round((v_na->>v.value)::numeric / 100, 2)) else v_na->v.value end)
    into v_uit from jsonb_each_text(velden) v;
  return v_uit || jsonb_build_object('id', v_na->>'id', 'opgeslagen', true);
end $$;
revoke all on function public.bot_geld(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.bot_geld(uuid, text, text, text, jsonb) to service_role;

commit;
