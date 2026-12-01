-- OPTIONEEL: koppelt je drie repos aan de projecten met dezelfde naam.
-- Uitvoeren in Supabase → SQL Editor, ná 20261012020000_github_repo.sql.
-- Raakt alleen projecten die nog geen repo hebben. Je kunt alles daarna in de app aanpassen.

update public.projects set github_repo = 'ab-nqq/courier-platform'
  where name = 'Courier' and github_repo is null;
update public.projects set github_repo = 'ab-nqq/LaneChaser'
  where name = 'Lane Chaser' and github_repo is null;
update public.projects set github_repo = 'ab-nqq/tekerv2'
  where name = 'Teker v2' and github_repo is null;
