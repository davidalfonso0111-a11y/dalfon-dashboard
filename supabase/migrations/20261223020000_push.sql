-- Meldingen (web push) op je iPhone of computer: nieuwe mail, nieuw voorstel of nieuwe taak van je assistent.
-- Uitvoeren in Supabase → SQL Editor, na 20261223010000_mails.sql. Veilig om opnieuw uit te voeren.
--
-- Werking: een trigger zet een melding in push_outbox en tikt met pg_net het dashboard aan (/api/push), met
-- alleen het willekeurige ID van die melding. Het dashboard haalt de melding één keer op en verstuurt haar.

create extension if not exists pg_net;

-- De toestellen waarop je meldingen hebt aangezet.
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null check (char_length(endpoint) <= 1000 and endpoint ~ '^https://'),
  p256dh      text not null check (char_length(p256dh) between 20 and 200),
  auth        text not null check (char_length(auth) between 10 and 100),
  created_at  timestamptz not null default now(),
  unique (user_id, endpoint)
);

alter table public.push_subscriptions enable row level security;

revoke all on public.push_subscriptions from anon;
revoke all on public.push_subscriptions from authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Meldingen die nog verstuurd moeten worden. Alleen de functies hieronder schrijven hierin.
create table if not exists public.push_outbox (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  body        text not null,
  url         text not null check (url ~ '^/[a-z]*$'),
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz
);

create index if not exists push_outbox_user_idx on public.push_outbox (user_id, created_at desc);

-- Geen "force" bij deze twee tabellen: de functies hieronder draaien als eigenaar.
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon;
revoke all on public.push_outbox from authenticated;
grant select on public.push_outbox to authenticated;

drop policy if exists "push_outbox_select_own" on public.push_outbox;
create policy "push_outbox_select_own" on public.push_outbox
  for select to authenticated using (user_id = (select auth.uid()));

-- Zet een melding klaar en tikt het dashboard aan. Een fout hier mag nooit het opslaan van de mail of taak tegenhouden.
create or replace function public.queue_push(p_user uuid, p_title text, p_body text, p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.push_subscriptions where user_id = p_user) then
    return;
  end if;

  delete from public.push_outbox where created_at < now() - interval '1 day';

  -- Rem: nooit meer dan 10 meldingen in 5 minuten.
  if (select count(*) from public.push_outbox
      where user_id = p_user and created_at > now() - interval '5 minutes') >= 10 then
    return;
  end if;

  insert into public.push_outbox (user_id, title, body, url)
  values (p_user, left(p_title, 100), left(p_body, 200), p_url)
  returning id into v_id;

  -- pg_net verstuurt pas nadat deze transactie is opgeslagen.
  perform net.http_post(
    url := 'https://app.dalfonwork.shop/api/push',
    body := jsonb_build_object('id', v_id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000
  );
exception when others then
  raise warning 'Melding klaarzetten mislukt: %', sqlstate;
end;
$$;

create or replace function public.push_on_mail()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Reclame en andere mail met lage dringendheid geeft geen melding; oude mail ook niet.
  if new.urgency <> 'laag' and new.received_at > now() - interval '1 day' then
    perform public.queue_push(
      new.user_id,
      case when new.urgency = 'dringend' then 'Dringend: ' else '' end
        || coalesce(nullif(btrim(new.from_name), ''), new.from_address),
      coalesce(nullif(btrim(new.subject), ''), '(geen onderwerp)'),
      '/postvak'
    );
  end if;
  return null;
end;
$$;

drop trigger if exists mails_push on public.mails;
create trigger mails_push after insert on public.mails
  for each row execute function public.push_on_mail();

create or replace function public.push_on_proposal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.queue_push(new.user_id, 'Nieuw voorstel van je assistent', new.title, '/voorstellen');
  return null;
end;
$$;

drop trigger if exists ai_inbox_push on public.ai_inbox;
create trigger ai_inbox_push after insert on public.ai_inbox
  for each row execute function public.push_on_proposal();

create or replace function public.push_on_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Alleen taken die van buiten komen (n8n). Een taak die je zelf in het dashboard maakt, geeft geen melding.
  if (select auth.uid()) is null then
    perform public.queue_push(new.user_id, 'Nieuwe taak', new.title, '/taken');
  end if;
  return null;
end;
$$;

drop trigger if exists tasks_push on public.tasks;
create trigger tasks_push after insert on public.tasks
  for each row execute function public.push_on_task();

-- Knop "Stuur een testmelding" in Instellingen: altijd naar je eigen toestellen.
create or replace function public.test_push()
returns void
language sql
security definer
set search_path = ''
as $$
  select public.queue_push(auth.uid(), 'Meldingen werken', 'Je krijgt hier een seintje bij nieuwe mail en voorstellen.', '/');
$$;

-- Het dashboard haalt een melding op. Werkt één keer, binnen 10 minuten, en alleen met het willekeurige ID.
create or replace function public.claim_push(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.push_outbox;
begin
  update public.push_outbox set claimed_at = now()
  where id = p_id and claimed_at is null and created_at > now() - interval '10 minutes'
  returning * into v;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'title', v.title, 'body', v.body, 'url', v.url,
    'subscriptions', coalesce(
      (select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
       from public.push_subscriptions s where s.user_id = v.user_id), '[]'::jsonb)
  );
end;
$$;

-- Ruimt toestellen op die geen meldingen meer aannemen, alleen van de gebruiker van die melding.
create or replace function public.finish_push(p_id uuid, p_gone text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions s
  using public.push_outbox o
  where o.id = p_id
    and o.claimed_at > now() - interval '10 minutes'
    and s.user_id = o.user_id
    and s.endpoint = any (p_gone);
$$;

revoke all on function public.queue_push(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.push_on_mail() from public, anon, authenticated;
revoke all on function public.push_on_proposal() from public, anon, authenticated;
revoke all on function public.push_on_task() from public, anon, authenticated;
revoke all on function public.test_push() from public, anon, authenticated;
revoke all on function public.claim_push(uuid) from public, anon, authenticated;
revoke all on function public.finish_push(uuid, text[]) from public, anon, authenticated;
grant execute on function public.test_push() to authenticated;
grant execute on function public.claim_push(uuid) to anon;
grant execute on function public.finish_push(uuid, text[]) to anon;
