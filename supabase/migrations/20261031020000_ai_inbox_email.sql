-- AB structured — mailconcepten in het AI-postvak.
-- Uitvoeren in Supabase → SQL Editor (één keer), ná 20261031010000_ai_inbox.sql.

alter table public.ai_inbox
  add column if not exists to_address text,
  add column if not exists send_error text,
  add column if not exists sent_at timestamptz;

alter table public.ai_inbox drop constraint if exists ai_inbox_kind_check;
alter table public.ai_inbox add constraint ai_inbox_kind_check
  check (kind in ('task', 'idea', 'note', 'email'));

alter table public.ai_inbox drop constraint if exists ai_inbox_status_check;
alter table public.ai_inbox add constraint ai_inbox_status_check
  check (status in ('new', 'accepted', 'dismissed', 'sending', 'sent', 'failed'));

alter table public.ai_inbox drop constraint if exists ai_inbox_to_address_check;
alter table public.ai_inbox add constraint ai_inbox_to_address_check
  check (to_address is null or (char_length(to_address) <= 254 and to_address ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));

alter table public.ai_inbox drop constraint if exists ai_inbox_send_error_check;
alter table public.ai_inbox add constraint ai_inbox_send_error_check
  check (send_error is null or char_length(send_error) <= 300);

-- Een mail heeft altijd een ontvanger en een tekst.
alter table public.ai_inbox drop constraint if exists ai_inbox_email_fields_check;
alter table public.ai_inbox add constraint ai_inbox_email_fields_check
  check (kind <> 'email' or (to_address is not null and body is not null));
