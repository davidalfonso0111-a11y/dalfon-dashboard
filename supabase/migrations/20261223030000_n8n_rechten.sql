-- Rechten voor n8n (service-sleutel) om mails op te slaan en de Telegram-assistent te laten lezen en voorstellen.
-- Uitvoeren in Supabase → SQL Editor, na 20261223010000_mails.sql. Veilig om opnieuw uit te voeren.
--
-- Bewust krap: nergens wijzigen of verwijderen, en in taken, ideeën, projecten en betalingen alleen lezen.

grant select, insert on public.mails to service_role;
grant select, insert on public.ai_inbox to service_role;
grant select on public.tasks to service_role;
grant select on public.ideas to service_role;
grant select on public.projects to service_role;
grant select on public.project_links to service_role;
grant select on public.payments to service_role;
