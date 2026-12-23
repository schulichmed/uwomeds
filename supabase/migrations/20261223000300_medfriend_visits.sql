-- MedFriend's visit counter, back on uwomeds.com. On schulichmed.github.io a Worker on a personal
-- Cloudflare account counted it, and the switch-over dropped it (plan Task 28). Here each MedFriend
-- page sends the random device id it keeps in localStorage, and the hub shows how many devices
-- have opened MedFriend. The table holds those ids only: no name, email, account or address, so
-- a reader on a laptop and a phone counts twice, as before. Only signed-in Western accounts can
-- add one, and each account at most 10 new ids a day (America/Toronto), so no one can run the
-- count up. The daily log keeps the account but not the id, and only for today and yesterday.
create table public.medfriend_visitors (
  id text primary key check (id ~ '^[a-z0-9]{8,40}$'),
  created_at timestamptz not null default now()
);
alter table public.medfriend_visitors enable row level security;
revoke all on public.medfriend_visitors from anon, authenticated;

create table public.medfriend_visit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index medfriend_visit_log_user_day on public.medfriend_visit_log (user_id, created_at);
alter table public.medfriend_visit_log enable row level security;
revoke all on public.medfriend_visit_log from anon, authenticated;

-- Record this device (if it is new and the account is under today's limit) and return how many
-- devices have opened MedFriend. Null when the caller is signed out or blocked.
create function public.medfriend_visit(visitor text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today timestamptz := date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto';
begin
  if me is null or public.current_app_role() is null then return null; end if;
  if visitor is null or visitor !~ '^[a-z0-9]{8,40}$' then return null; end if;
  if not exists (select 1 from public.medfriend_visitors where id = visitor) then
    perform pg_advisory_xact_lock(hashtext('medfriend_visit:' || me::text));
    if (select count(*) from public.medfriend_visit_log where user_id = me and created_at >= today) < 10 then
      insert into public.medfriend_visitors (id) values (visitor) on conflict (id) do nothing;
      if found then
        insert into public.medfriend_visit_log (user_id) values (me);
        delete from public.medfriend_visit_log where created_at < today - interval '1 day';
      end if;
    end if;
  end if;
  return (select count(*) from public.medfriend_visitors);
end
$$;

revoke execute on function public.medfriend_visit(text) from public, anon;
grant execute on function public.medfriend_visit(text) to authenticated;

-- The privacy page says visit counts use no cookies. MedFriend's counter keeps a random id in the
-- browser, so the page says so, in the same bullet, only where that bullet is still word for word.
update public.content_items
set data = jsonb_set(data, '{body_md}', to_jsonb(replace(data->>'body_md',
  'The counts use no cookies and keep no internet address. No tracking or advertising cookies.',
  'The counts use no cookies and keep no internet address. MedFriend pages also keep a random device id in your browser, so its visit counter counts each device once; the id is stored without your name, email or account. No tracking or advertising cookies.')))
where collection = 'page'
  and slug = 'privacy'
  and data->>'body_md' like '%The counts use no cookies and keep no internet address. No tracking or advertising cookies.%';

notify pgrst, 'reload schema';
