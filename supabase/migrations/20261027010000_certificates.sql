-- AB structured — trading-certificaten (afbeelding, datum, titel en tekst).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261021020000_trade_note_length.sql.

create table if not exists public.certificates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  title       text not null
                check (char_length(btrim(title)) between 1 and 120),
  body        text
                check (body is null or char_length(body) <= 2000),
  cert_date   date not null,
  -- Pad van de afbeelding in de privé-bucket "certificate-images" (optioneel).
  image_path  text
                check (image_path is null or char_length(image_path) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.certificates is 'Trading-certificaten die je zelf invoert.';

create index if not exists certificates_user_date_idx
  on public.certificates (user_id, cert_date desc);

drop trigger if exists certificates_set_updated_at on public.certificates;
create trigger certificates_set_updated_at
  before update on public.certificates
  for each row execute function public.set_updated_at();

alter table public.certificates enable row level security;
alter table public.certificates force row level security;

revoke all on public.certificates from anon;
grant select, insert, update, delete on public.certificates to authenticated;

drop policy if exists "certificates_select_own" on public.certificates;
create policy "certificates_select_own" on public.certificates
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "certificates_insert_own" on public.certificates;
create policy "certificates_insert_own" on public.certificates
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "certificates_update_own" on public.certificates;
create policy "certificates_update_own" on public.certificates
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "certificates_delete_own" on public.certificates;
create policy "certificates_delete_own" on public.certificates
  for delete to authenticated using (user_id = (select auth.uid()));

-- Privé-bucket voor afbeeldingen: nooit publiek, alleen JPG/PNG/WEBP tot 3 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-images', 'certificate-images', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 3145728,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "certificate_images_select_own" on storage.objects;
create policy "certificate_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'certificate-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "certificate_images_insert_own" on storage.objects;
create policy "certificate_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'certificate-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "certificate_images_update_own" on storage.objects;
create policy "certificate_images_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'certificate-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'certificate-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "certificate_images_delete_own" on storage.objects;
create policy "certificate_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificate-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
