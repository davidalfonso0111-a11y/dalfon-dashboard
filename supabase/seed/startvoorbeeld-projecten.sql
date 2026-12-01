-- OPTIONEEL startvoorbeeld: jouw vijf projecten met hun URL's.
-- Uitvoeren in Supabase → SQL Editor, ná 20261012010000_projects.sql.
--
-- Veilig om te proberen:
--  * doet niets als je al projecten hebt;
--  * doet niets als er niet precies één gebruiker bestaat (jouw account);
--  * je kunt alles daarna in de app aanpassen of verwijderen.
--
-- Let op: bij n8n wordt automatisch /healthz gecontroleerd, niet de inlogpagina.

do $$
declare
  uid uuid;
  user_count integer;
  p_id uuid;
begin
  select count(*) into user_count from auth.users;
  if user_count <> 1 then
    raise notice 'Overgeslagen: verwacht precies 1 gebruiker, gevonden %.', user_count;
    return;
  end if;
  select id into uid from auth.users limit 1;

  if exists (select 1 from public.projects where user_id = uid) then
    raise notice 'Overgeslagen: je hebt al projecten.';
    return;
  end if;

  -- 1. Courier
  insert into public.projects (user_id, name, sort_order) values (uid, 'Courier', 0) returning id into p_id;
  insert into public.project_links (user_id, project_id, label, url, kind, sort_order) values
    (uid, p_id, 'Platform', 'https://courier-platform-theta.vercel.app/login', 'website', 0),
    (uid, p_id, 'API',      'https://courierapi-production-7e7d.up.railway.app/', 'api', 1);

  -- 2. Lane Chaser
  insert into public.projects (user_id, name, sort_order) values (uid, 'Lane Chaser', 1) returning id into p_id;
  insert into public.project_links (user_id, project_id, label, url, kind, sort_order) values
    (uid, p_id, 'Game', 'https://lanechaser-kappa.vercel.app/', 'website', 0);

  -- 3. Teker v2
  insert into public.projects (user_id, name, sort_order) values (uid, 'Teker v2', 2) returning id into p_id;
  insert into public.project_links (user_id, project_id, label, url, kind, sort_order) values
    (uid, p_id, 'Site', 'https://tekerv2.vercel.app/', 'website', 0);

  -- 4. Oronero Temse
  insert into public.projects (user_id, name, sort_order) values (uid, 'Oronero Temse', 3) returning id into p_id;
  insert into public.project_links (user_id, project_id, label, url, kind, sort_order) values
    (uid, p_id, 'Website', 'https://oronerotemse.be/', 'website', 0),
    (uid, p_id, 'Beheer',  'https://admin.oronerotemse.be/admin/login', 'admin', 1),
    (uid, p_id, 'n8n',     'https://n8n.oronerotemse.be/', 'n8n', 2);

  -- 5. AB Test
  insert into public.projects (user_id, name, sort_order) values (uid, 'AB Test', 4) returning id into p_id;
  insert into public.project_links (user_id, project_id, label, url, kind, sort_order) values
    (uid, p_id, 'Dashboard', 'https://abtest.website/dashboard/', 'website', 0),
    (uid, p_id, 'n8n',       'https://n8n.abtest.website/', 'n8n', 1);

  raise notice 'Klaar: 5 projecten toegevoegd.';
end $$;
