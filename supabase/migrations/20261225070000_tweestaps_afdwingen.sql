-- Tweestapsverificatie ook in de database afdwingen. PAS TOEPASSEN nadat de versie met het scherm
-- /tweestaps live staat: anders ziet de oude site niets meer zodra je tweestaps instelt.
-- Zonder ingestelde tweestaps verandert er niets. De service-sleutel (Eunice, synchronisaties) valt hier buiten.

create function public.mfa_in_orde() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified');
$$;
revoke all on function public.mfa_in_orde() from public, anon;
grant execute on function public.mfa_in_orde() to authenticated;

do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
    -- Inloggen leest user_access al vóór de tweede stap.
    and c.relname <> 'user_access'
  loop
    execute format('create policy mfa_vereist on public.%I as restrictive for all to authenticated using ((select public.mfa_in_orde())) with check ((select public.mfa_in_orde()))', t.relname);
  end loop;
end $$;

-- Terugdraaien loopt via een functie die RLS overslaat, dus ook daar de tweede stap eisen.
create or replace function public.dashboard_herstel(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.mfa_in_orde() then raise exception 'Niet ingelogd'; end if;
  return public.bot_dashboard(auth.uid(), 'herstel', null, p_id::text);
end $$;
