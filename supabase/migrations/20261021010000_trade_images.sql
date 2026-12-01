-- AB structured — meerdere afbeeldingen per trade.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261013020000_user_settings.sql.
-- Bestaande afbeeldingen (trades.image_path) worden meteen overgenomen.

create table if not exists public.trade_images (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  trade_id    uuid not null
                references public.trades (id) on delete cascade,
  -- Pad in de privé-bucket "trade-images", altijd onder je eigen gebruikersmap.
  image_path  text not null
                check (char_length(image_path) between 1 and 300),
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

comment on table public.trade_images is 'Afbeeldingen bij een trade (meerdere mogelijk).';

create index if not exists trade_images_trade_idx
  on public.trade_images (trade_id, position);
create index if not exists trade_images_user_idx
  on public.trade_images (user_id);

alter table public.trade_images enable row level security;
alter table public.trade_images force row level security;

revoke all on public.trade_images from anon;
grant select, insert, update, delete on public.trade_images to authenticated;

drop policy if exists "trade_images_rows_select_own" on public.trade_images;
create policy "trade_images_rows_select_own" on public.trade_images
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Een afbeelding mag alleen aan een trade van jezelf hangen.
drop policy if exists "trade_images_rows_insert_own" on public.trade_images;
create policy "trade_images_rows_insert_own" on public.trade_images
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.trades t
      where t.id = trade_id and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "trade_images_rows_update_own" on public.trade_images;
create policy "trade_images_rows_update_own" on public.trade_images
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "trade_images_rows_delete_own" on public.trade_images;
create policy "trade_images_rows_delete_own" on public.trade_images
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Bestaande afbeeldingen overnemen (veilig om opnieuw uit te voeren).
insert into public.trade_images (user_id, trade_id, image_path, position)
select t.user_id, t.id, t.image_path, 0
from public.trades t
where t.image_path is not null
  and not exists (
    select 1 from public.trade_images i
    where i.trade_id = t.id and i.image_path = t.image_path
  );
