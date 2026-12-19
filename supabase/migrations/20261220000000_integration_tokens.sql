-- Stores the owner's Google refresh token for the Gmail and Calendar integrations.
-- Run once in the Supabase SQL editor (or with the Supabase CLI).
-- RLS is enabled with no policies, so the browser can never read tokens.
-- Only server code using the service role key reads and writes this table.
create table if not exists public.integration_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  refresh_token text not null,
  scopes text not null default '',
  account_email text,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.integration_tokens enable row level security;
revoke all on public.integration_tokens from anon, authenticated;
