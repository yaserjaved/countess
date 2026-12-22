-- Sign-in handoff. The home-screen app and Safari keep separate storage, so a sign-in link that
-- opens in Safari signs Safari in, not the app that asked for it. The app now puts a random secret
-- in the link (`?h=`); the page the link opens stores that browser's refresh token under the
-- secret's hash, and the waiting app (or another device) takes it once and signs itself in.
-- Rows live for 15 minutes and can only be read by whoever holds the secret.

create table public.auth_handoffs (
  secret_hash text primary key,
  refresh_token text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- No policies: the table is only reachable through the two functions below.
alter table public.auth_handoffs enable row level security;
revoke all on public.auth_handoffs from anon, authenticated;

create or replace function public.handoff_put(p_secret text, p_refresh_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if length(p_secret) < 32 then
    raise exception 'secret too short';
  end if;
  delete from public.auth_handoffs where created_at < now() - interval '15 minutes';
  insert into public.auth_handoffs (secret_hash, refresh_token, user_id)
  values (encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'), p_refresh_token, auth.uid())
  on conflict (secret_hash) do nothing;
end;
$$;

create or replace function public.handoff_take(p_secret text)
returns text
language sql
security definer
set search_path = ''
as $$
  delete from public.auth_handoffs
  where secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')
    and created_at > now() - interval '15 minutes'
  returning refresh_token;
$$;

revoke all on function public.handoff_put(text, text) from public;
revoke all on function public.handoff_take(text) from public;
grant execute on function public.handoff_put(text, text) to authenticated;
grant execute on function public.handoff_take(text) to anon, authenticated;
