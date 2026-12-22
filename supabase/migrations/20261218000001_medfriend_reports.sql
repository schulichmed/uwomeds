-- Plan Task 28: MedFriend reader reports go through uwomeds.com, signed in. A report opens a
-- GitHub issue that never names the reader; this log only counts reports so one account can
-- send at most 20 a day (America/Toronto). Readers cannot read or change the log directly.
create table public.medfriend_report_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index medfriend_report_log_user_day on public.medfriend_report_log (user_id, created_at);

alter table public.medfriend_report_log enable row level security;
revoke all on public.medfriend_report_log from anon, authenticated;

-- Count one report for the caller if they are under today's limit. True when it may be sent.
create function public.medfriend_report_take() returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today timestamptz := date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto';
begin
  if me is null or public.current_app_role() is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext('medfriend_report:' || me::text));
  if (select count(*) from public.medfriend_report_log where user_id = me and created_at >= today) >= 20 then
    return false;
  end if;
  insert into public.medfriend_report_log (user_id) values (me);
  return true;
end
$$;

revoke execute on function public.medfriend_report_take() from public, anon;
grant execute on function public.medfriend_report_take() to authenticated;

notify pgrst, 'reload schema';
