-- Pincode bij het openen van de app. De tabellen hebben RLS zonder regels: alleen de functies hieronder komen erbij.
create table public.app_pin (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hash text not null,
  attempts int not null default 0,
  locked_until timestamptz
);
create table public.app_pin_open (
  session_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  open_until timestamptz not null
);
alter table public.app_pin enable row level security;
alter table public.app_pin_open enable row level security;
revoke all on public.app_pin, public.app_pin_open from anon, authenticated;

create function public.pin_status() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from public.app_pin p where p.user_id = (select auth.uid())) then 'geen'
    when exists (select 1 from public.app_pin_open o where o.user_id = (select auth.uid())
      and o.session_id = (select auth.jwt() ->> 'session_id') and o.open_until > now()) then 'open'
    else 'dicht' end;
$$;

-- Controleert de code en telt foute pogingen: na 5 keer een kwartier dicht.
create function public.pin_openen(p_pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.app_pin; s text := auth.jwt() ->> 'session_id';
begin
  if auth.uid() is null or s is null or not public.mfa_in_orde() then raise exception 'Niet ingelogd'; end if;
  select * into r from public.app_pin where user_id = auth.uid() for update;
  if not found then return 'ok'; end if;
  if r.locked_until > now() then return 'geblokkeerd'; end if;
  if extensions.crypt(coalesce(p_pin, ''), r.hash) <> r.hash then
    update public.app_pin set
      attempts = case when r.attempts >= 4 then 0 else r.attempts + 1 end,
      locked_until = case when r.attempts >= 4 then now() + interval '15 minutes' end
      where user_id = auth.uid();
    return case when r.attempts >= 4 then 'geblokkeerd' else 'fout' end;
  end if;
  update public.app_pin set attempts = 0, locked_until = null where user_id = auth.uid();
  delete from public.app_pin_open where user_id = auth.uid() and open_until <= now();
  insert into public.app_pin_open (session_id, user_id, open_until) values (s, auth.uid(), now() + interval '12 hours')
    on conflict (session_id) do update set open_until = excluded.open_until;
  return 'ok';
end $$;

create function public.pin_instellen(p_pin text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.mfa_in_orde() then raise exception 'Niet ingelogd'; end if;
  if public.pin_status() = 'dicht' then raise exception 'Eerst ontgrendelen'; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4,6}$' then raise exception 'Ongeldige code'; end if;
  insert into public.app_pin (user_id, hash) values (auth.uid(), extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
    on conflict (user_id) do update set hash = excluded.hash, attempts = 0, locked_until = null;
  perform public.pin_openen(p_pin);
end $$;

create function public.pin_sluiten() returns void
language sql security definer set search_path = '' as $$
  delete from public.app_pin_open where user_id = (select auth.uid()) and session_id = (select auth.jwt() ->> 'session_id');
$$;

-- Uitzetten met de code. Zonder code (vergeten) kan alleen vlak na opnieuw inloggen met je wachtwoord.
create function public.pin_uitzetten(p_pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare uitslag text;
begin
  if auth.uid() is null or not public.mfa_in_orde() then raise exception 'Niet ingelogd'; end if;
  if p_pin is null then
    if not exists (select 1 from auth.sessions x where x.id::text = auth.jwt() ->> 'session_id'
      and x.user_id = auth.uid() and x.created_at > now() - interval '5 minutes') then return 'opnieuw-inloggen'; end if;
  else
    uitslag := public.pin_openen(p_pin);
    if uitslag <> 'ok' then return uitslag; end if;
  end if;
  delete from public.app_pin where user_id = auth.uid();
  delete from public.app_pin_open where user_id = auth.uid();
  return 'ok';
end $$;

revoke all on function public.pin_status(), public.pin_openen(text), public.pin_instellen(text), public.pin_sluiten(), public.pin_uitzetten(text) from public, anon;
grant execute on function public.pin_status(), public.pin_openen(text), public.pin_instellen(text), public.pin_sluiten(), public.pin_uitzetten(text) to authenticated;
