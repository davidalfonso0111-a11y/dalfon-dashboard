-- AB structured — ideeën (snel noteren, later herbekijken).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261012040000_trading.sql.
-- Alles wordt handmatig door jou ingevoerd.

create table if not exists public.ideas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  title       text not null
                check (char_length(btrim(title)) between 1 and 120),
  body        text
                check (body is null or char_length(body) <= 4000),
  status      text not null default 'new'
                check (status in ('new', 'developed', 'dropped')),
  -- Pad van de afbeelding in de privé-bucket "idea-images" (optioneel).
  image_path  text
                check (image_path is null or char_length(image_path) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.ideas is 'Ideeën die je zelf invoert. Status: new, developed, dropped.';

create index if not exists ideas_user_created_idx
  on public.ideas (user_id, created_at desc);

drop trigger if exists ideas_set_updated_at on public.ideas;
create trigger ideas_set_updated_at
  before update on public.ideas
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.ideas enable row level security;
alter table public.ideas force row level security;

revoke all on public.ideas from anon;
grant select, insert, update, delete on public.ideas to authenticated;

drop policy if exists "ideas_select_own" on public.ideas;
create policy "ideas_select_own" on public.ideas
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "ideas_insert_own" on public.ideas;
create policy "ideas_insert_own" on public.ideas
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "ideas_update_own" on public.ideas;
create policy "ideas_update_own" on public.ideas
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "ideas_delete_own" on public.ideas;
create policy "ideas_delete_own" on public.ideas
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Privé-bucket voor afbeeldingen: nooit publiek, alleen JPG/PNG/WEBP tot 3 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('idea-images', 'idea-images', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 3145728,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Elke gebruiker mag alleen in zijn eigen map (<user-id>/…) lezen en schrijven.
drop policy if exists "idea_images_select_own" on storage.objects;
create policy "idea_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "idea_images_insert_own" on storage.objects;
create policy "idea_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "idea_images_update_own" on storage.objects;
create policy "idea_images_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "idea_images_delete_own" on storage.objects;
create policy "idea_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'idea-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
