-- Plan Task 29: progress carry-over from the old MedFriend address. The moved notice on
-- schulichmed.github.io posts a reader's saved progress here (no sign-in there) and gets a
-- one-hour token; the reader then signs in on uwomeds.com, and the carry-over page claims the
-- token and merges the progress into their account. Rows are reachable only through these
-- functions. Expired rows are cleared on every new carry-over (builder call: no pg_cron).
create table public.medfriend_carryover (
  token uuid primary key default gen_random_uuid(),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 5242880),
  expires_at timestamptz not null default now() + interval '1 hour'
);

alter table public.medfriend_carryover enable row level security;
revoke all on public.medfriend_carryover from anon, authenticated;

-- Store a payload for an hour. Called signed out, through the site's API.
create function public.medfriend_carryover_put(entry_payload jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare t uuid;
begin
  delete from public.medfriend_carryover where expires_at < now();
  insert into public.medfriend_carryover (payload) values (entry_payload) returning token into t;
  return t;
end
$$;

-- Hand a signed-in, unblocked reader the payload once, and delete it. Null when the token is
-- unknown, used or expired.
create function public.medfriend_carryover_claim(entry_token uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare p jsonb;
begin
  if auth.uid() is null or public.current_app_role() is null then return null; end if;
  delete from public.medfriend_carryover
  where token = entry_token
  returning case when expires_at >= now() then payload end into p;
  return p;
end
$$;

revoke execute on function public.medfriend_carryover_put(jsonb), public.medfriend_carryover_claim(uuid) from public, anon, authenticated;
grant execute on function public.medfriend_carryover_put(jsonb) to anon, authenticated;
grant execute on function public.medfriend_carryover_claim(uuid) to authenticated;

notify pgrst, 'reload schema';
