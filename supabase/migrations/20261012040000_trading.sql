-- Personal OS — fase 2: trading-journal (trades per dag, met optionele notitie en afbeelding).
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261012030000_payments.sql.
-- Alles wordt handmatig door jou ingevoerd. Er is geen koppeling met een broker.

create table if not exists public.trades (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  trade_date  date not null,
  -- Resultaat in USD-cent. Negatief = verlies. Maximaal ±10 miljoen dollar.
  pnl_cents   integer not null
                check (pnl_cents between -1000000000 and 1000000000),
  note        text
                check (note is null or char_length(note) <= 1000),
  -- Pad van de afbeelding in de privé-bucket "trade-images" (optioneel).
  image_path  text
                check (image_path is null or char_length(image_path) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.trades is 'Handmatig ingevoerde trades. Meerdere per dag mogelijk.';

create index if not exists trades_user_date_idx
  on public.trades (user_id, trade_date);

drop trigger if exists trades_set_updated_at on public.trades;
create trigger trades_set_updated_at
  before update on public.trades
  for each row execute function public.set_updated_at();

-- Row Level Security
alter table public.trades enable row level security;
alter table public.trades force row level security;

revoke all on public.trades from anon;
grant select, insert, update, delete on public.trades to authenticated;

drop policy if exists "trades_select_own" on public.trades;
create policy "trades_select_own" on public.trades
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "trades_insert_own" on public.trades;
create policy "trades_insert_own" on public.trades
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "trades_update_own" on public.trades;
create policy "trades_update_own" on public.trades
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "trades_delete_own" on public.trades;
create policy "trades_delete_own" on public.trades
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Privé-bucket voor afbeeldingen: nooit publiek, alleen JPG/PNG/WEBP tot 3 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trade-images', 'trade-images', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 3145728,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Elke gebruiker mag alleen in zijn eigen map (<user-id>/…) lezen en schrijven.
drop policy if exists "trade_images_select_own" on storage.objects;
create policy "trade_images_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "trade_images_insert_own" on storage.objects;
create policy "trade_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trade-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "trade_images_update_own" on storage.objects;
create policy "trade_images_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'trade-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "trade_images_delete_own" on storage.objects;
create policy "trade_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'trade-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
