-- Eunice (de Telegram-bot) kan de gegevens van haar eigenaar lezen en beheren via één functie.
-- Alleen service_role mag ze uitvoeren. Niet toegankelijk: gebruikersrechten, push, syncer-geheim.
-- Elke wijziging komt in bot_log, zodat ze teruggedraaid kan worden.
create table public.bot_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  actie text not null,
  tabel text not null,
  row_id text not null,
  voor jsonb,
  extra jsonb,
  hersteld_at timestamptz
);
alter table public.bot_log enable row level security;
revoke all on public.bot_log from anon, authenticated;

create function public.bot_dashboard(
  p_user uuid, p_actie text, p_tabel text default null, p_id text default null,
  p_data jsonb default '{}'::jsonb, p_zoek text default null,
  p_van date default null, p_tot date default null, p_limit int default 40
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  schrijf constant text[] := array['tasks','ideas','payments','calendar_events','ledger_entries','projects','project_links',
    'trades','leads','clips','clip_campaigns','certificates','holdings','credentials','mails'];
  lees constant text[] := array['ai_inbox','crypto_changes','coach_messages','trade_images','live_positions'];
  data jsonb := coalesce(p_data, '{}'::jsonb);
  cols text; datumkol text; v_voor jsonb; v_na jsonb; v_extra jsonb; v_id text; r record; v_log public.bot_log;
  p public.payments; vandaag date := (now() at time zone 'Europe/Brussels')::date; volgende date; maand date; ledger_id uuid;
begin
  if p_actie = 'logboek' then
    return (select coalesce(jsonb_agg(x), '[]') from (
      select id as log_id, at, actie, tabel, coalesce(voor->>'title', voor->>'name', voor->>'description', voor->>'subject') as wat, hersteld_at
      from public.bot_log where user_id = p_user order by id desc limit 20) x);
  end if;

  if p_actie = 'herstel' then
    select * into v_log from public.bot_log where id = p_id::bigint and user_id = p_user and hersteld_at is null for update;
    if not found then raise exception 'Niets om te herstellen met dit logboeknummer'; end if;
    if v_log.actie = 'toevoegen' then
      execute format('delete from public.%I where id::text = $1 and user_id = $2', v_log.tabel) using v_log.row_id, p_user;
    elsif v_log.actie = 'verwijderen' then
      execute format('insert into public.%I select * from jsonb_populate_record(null::public.%I, $1)', v_log.tabel, v_log.tabel) using v_log.voor;
      if v_log.tabel = 'projects' then insert into public.project_links select * from jsonb_populate_recordset(null::public.project_links, coalesce(v_log.extra, '[]')); end if;
      if v_log.tabel = 'trades' then insert into public.trade_images select * from jsonb_populate_recordset(null::public.trade_images, coalesce(v_log.extra, '[]')); end if;
    else
      select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns
        where table_schema = 'public' and table_name = v_log.tabel and column_name not in ('id','user_id') and is_generated = 'NEVER';
      execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(t, $1)) where t.id::text = $2 and t.user_id = $3', v_log.tabel, cols, cols)
        using v_log.voor, v_log.row_id, p_user;
      if v_log.actie = 'betaald' then delete from public.ledger_entries where id = (v_log.extra->>'ledger_id')::uuid and user_id = p_user; end if;
    end if;
    update public.bot_log set hersteld_at = now() where id = v_log.id;
    return jsonb_build_object('hersteld', v_log.actie, 'onderdeel', v_log.tabel);
  end if;

  if p_actie = 'betaald' then
    select * into p from public.payments where id::text = p_id and user_id = p_user for update;
    if not found then raise exception 'Betaling niet gevonden'; end if;
    if p.repeat = 'none' and p.paid_at is not null then raise exception 'Deze betaling staat al als betaald'; end if;
    if p.paid_at > now() - interval '10 minutes' then raise exception 'Deze betaling is net al afgevinkt'; end if;
    v_voor := to_jsonb(p);
    volgende := p.due_date;
    if p.repeat <> 'none' then
      maand := (date_trunc('month', p.due_date) + case when p.repeat = 'monthly' then interval '1 month' else interval '1 year' end)::date;
      volgende := maand + (least(coalesce(p.anchor_day, extract(day from p.due_date)::int),
        extract(day from maand + interval '1 month' - interval '1 day')::int) - 1);
    end if;
    update public.payments set paid_at = now(), due_date = volgende where id = p.id;
    if coalesce(p.amount_cents, 0) <> 0 then
      insert into public.ledger_entries (user_id, entry_date, entry_month, amount_cents, category, source, payment_id, description)
      values (p_user, vandaag, date_trunc('month', vandaag)::date, -abs(p.amount_cents), 'other', 'other', p.id,
        'Betaling: ' || left(btrim(p.name), 100) || case p.repeat when 'monthly' then ' (maandelijks)' when 'yearly' then ' (jaarlijks)' else '' end)
      returning id into ledger_id;
    end if;
    insert into public.bot_log (user_id, actie, tabel, row_id, voor, extra)
      values (p_user, 'betaald', 'payments', p.id::text, v_voor, jsonb_build_object('ledger_id', ledger_id));
    return jsonb_build_object('betaald', p.name, 'bedrag_eur', p.amount_cents / 100.0, 'geboekt', ledger_id is not null,
      'volgende_vervaldatum', case when p.repeat = 'none' then null else volgende end);
  end if;

  if p_tabel is null or not (p_tabel = any(schrijf) or (p_actie = 'lees' and p_tabel = any(lees))) then
    raise exception 'Onderdeel % is hiervoor niet toegankelijk', p_tabel;
  end if;

  if p_actie = 'lees' then
    datumkol := case p_tabel when 'tasks' then 'due_date' when 'payments' then 'due_date' when 'calendar_events' then 'starts_at'
      when 'ledger_entries' then 'entry_date' when 'trades' then 'trade_date' when 'certificates' then 'cert_date' when 'clips' then 'posted_on'
      when 'mails' then 'received_at' when 'crypto_changes' then 'changed_at' when 'live_positions' then 'opened_at' else 'created_at' end;
    execute format($q$
      select coalesce(jsonb_agg(case when $2 is null then
          (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'string' and length(e.value #>> '{}') > 300 then to_jsonb(left(e.value #>> '{}', 300) || '…') else e.value end)
             from jsonb_each(x.j) e) else x.j end), '[]')
      from (select to_jsonb(t) - 'user_id' - 'image_path' as j from public.%I t
        where t.user_id = $1 and ($2 is null or t.id::text = $2)
          and ($3 is null or to_jsonb(t)::text ilike '%%' || $3 || '%%')
          and ($4 is null or t.%I::date >= $4) and ($5 is null or t.%I::date <= $5)
        order by t.%I desc nulls last limit $6) x $q$, p_tabel, datumkol, datumkol, datumkol)
      into v_na using p_user, p_id, p_zoek, p_van, p_tot, least(greatest(coalesce(p_limit, 40), 1), 200);
    return v_na;
  end if;

  data := data - array['id','user_id','created_at','updated_at','image_path','reminded_at','remind_at','paid_at','payment_id','entry_month','anchor_day'];
  if data ? 'entry_date' then data := data || jsonb_build_object('entry_month', date_trunc('month', (data->>'entry_date')::date)::date); end if;
  if p_tabel = 'payments' and data ? 'due_date' then data := data || jsonb_build_object('anchor_day', extract(day from (data->>'due_date')::date)::int); end if;
  if p_tabel = 'project_links' and data ? 'url' and data->>'url' !~* '^https?://' then raise exception 'Een link moet met http of https beginnen'; end if;
  if data->>'project_id' is not null and not exists (select 1 from public.projects where id::text = data->>'project_id' and user_id = p_user)
    or data->>'campaign_id' is not null and not exists (select 1 from public.clip_campaigns where id::text = data->>'campaign_id' and user_id = p_user)
    or data->>'idea_id' is not null and not exists (select 1 from public.ideas where id::text = data->>'idea_id' and user_id = p_user)
    or data->>'trade_id' is not null and not exists (select 1 from public.trades where id::text = data->>'trade_id' and user_id = p_user)
  then raise exception 'Verwijzing naar iets dat niet bestaat'; end if;

  if p_actie in ('wijzigen', 'verwijderen') then
    execute format('select to_jsonb(t) from public.%I t where t.id::text = $1 and t.user_id = $2 for update', p_tabel) into v_voor using p_id, p_user;
    if v_voor is null then raise exception 'Niet gevonden'; end if;
  end if;

  if p_actie = 'verwijderen' then
    if p_tabel = 'projects' then select jsonb_agg(to_jsonb(l)) into v_extra from public.project_links l where l.project_id::text = p_id; end if;
    if p_tabel = 'trades' then select jsonb_agg(to_jsonb(i)) into v_extra from public.trade_images i where i.trade_id::text = p_id; end if;
    execute format('delete from public.%I where id::text = $1 and user_id = $2', p_tabel) using p_id, p_user;
    insert into public.bot_log (user_id, actie, tabel, row_id, voor, extra) values (p_user, 'verwijderen', p_tabel, p_id, v_voor, v_extra);
    return jsonb_build_object('verwijderd', v_voor - 'user_id');
  end if;

  if p_actie = 'toevoegen' then
    data := data || jsonb_build_object('user_id', p_user);
    if p_tabel = 'calendar_events' then data := data || '{"source":"bot"}'; end if;
  end if;
  select string_agg(quote_ident(column_name), ',') into cols from information_schema.columns
    where table_schema = 'public' and table_name = p_tabel and data ? column_name and is_generated = 'NEVER';
  if cols is null then raise exception 'Geen geldige velden meegegeven'; end if;
  for r in select k from jsonb_object_keys(data) k where k not in
    (select column_name from information_schema.columns where table_schema = 'public' and table_name = p_tabel)
  loop raise exception 'Onbekend veld: %', r.k; end loop;

  if p_actie = 'toevoegen' then
    execute format('insert into public.%I as t (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning to_jsonb(t)', p_tabel, cols, cols, p_tabel)
      into v_na using data;
    v_id := v_na->>'id';
  elsif p_actie = 'wijzigen' then
    execute format('update public.%I t set (%s) = (select %s from jsonb_populate_record(t, $1)) where t.id::text = $2 and t.user_id = $3 returning to_jsonb(t)', p_tabel, cols, cols)
      into v_na using data, p_id, p_user;
    v_id := p_id;
  else
    raise exception 'Onbekende actie';
  end if;
  insert into public.bot_log (user_id, actie, tabel, row_id, voor) values (p_user, p_actie, p_tabel, v_id, v_voor);
  return v_na - 'user_id';
end $$;

revoke all on function public.bot_dashboard(uuid, text, text, text, jsonb, text, date, date, int) from public, anon, authenticated;
grant execute on function public.bot_dashboard(uuid, text, text, text, jsonb, text, date, date, int) to service_role;
