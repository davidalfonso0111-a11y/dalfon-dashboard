-- Eunice (Telegram-assistent) mag je boekhouding lezen als samenvatting. Alleen lezen. Veilig om opnieuw uit te voeren.
create or replace function public.bot_finance_summary(p_user uuid, p_from date, p_to date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with r as (
    select entry_date, amount_cents, category, source, description
    from public.ledger_entries
    where user_id = p_user and entry_date between p_from and p_to
  )
  select jsonb_build_object(
    'van', p_from,
    'tot', p_to,
    'aantal_regels', count(*),
    'inkomsten_euro', round(coalesce(sum(amount_cents) filter (where amount_cents > 0), 0) / 100.0, 2),
    'uitgaven_euro', round(coalesce(-sum(amount_cents) filter (where amount_cents < 0), 0) / 100.0, 2),
    'netto_euro', round(coalesce(sum(amount_cents), 0) / 100.0, 2),
    'per_categorie', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select category as categorie,
             round(coalesce(sum(amount_cents) filter (where amount_cents > 0), 0) / 100.0, 2) as inkomsten_euro,
             round(coalesce(-sum(amount_cents) filter (where amount_cents < 0), 0) / 100.0, 2) as uitgaven_euro
      from r group by category order by category) x),
    'per_bron', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select source as bron, round(sum(amount_cents) / 100.0, 2) as netto_euro from r group by source order by source) x),
    'grootste_uitgaven', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select entry_date as datum, description as omschrijving, round(-amount_cents / 100.0, 2) as euro
      from r where amount_cents < 0 order by amount_cents limit 8) x)
  )
  from r;
$$;

revoke all on function public.bot_finance_summary(uuid, date, date) from public, anon, authenticated;
grant execute on function public.bot_finance_summary(uuid, date, date) to service_role;
grant select on public.ledger_entries to service_role;
