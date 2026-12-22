-- How long the site keeps records (2026-12-22, replacing "kept permanently"): each cohort
-- moves on, so the site keeps what the next cohort uses and the council exports the rest
-- (/admin/export/) to its own Google Drive before the IT Director clears it once a year.
--
--   club budgets, transition reports, task-board tasks  this academic year and last (2 years)
--   new club proposals                                   2 academic years (the club stays)
--   room bookings                                        1 year after the event
--   election nominations and platforms                   1 year after the election
--   election speech recordings                           30 days after voting closes
--   sign-in accounts                                     3 years without signing in
--
-- Never cleared: clubs and their pages, exec rosters and board helpers, admins and anyone with
-- a role, blocked accounts, allowed emails, page content, research opportunities.
-- The periods live in retention_rules() alone; change them there (a new migration).

create function public.retention_rules() returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_build_object(
    'club_years', 2,
    'proposal_years', 2,
    'booking_months', 12,
    'nomination_months', 12,
    'speech_days', 30,
    'account_years', 3)
$$;
grant execute on function public.retention_rules() to authenticated;

-- The first academic year (its starting calendar year) that is kept for year-based records.
create function public.retention_first_year() returns int
language sql stable set search_path = ''
as $$ select left(public.academic_year(now()), 4)::int - ((public.retention_rules() ->> 'club_years')::int - 1) $$;

-- When an election is over: voting closed, else nominations closed, else when it was made.
create function public.election_over_at(e public.elections) returns timestamptz
language sql stable set search_path = ''
as $$ select coalesce(e.voting_close, e.nominations_close, e.created_at) $$;

-- May the IT Director delete this speech recording? Only once it's past its keep period.
create function public.election_speech_expired(p_name text) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare parts text[] := string_to_array(p_name, '/');
begin
  if cardinality(parts) <> 3 or parts[1] !~ '^[0-9a-f-]{36}$' then return false; end if;
  return exists (select 1 from public.elections e where e.id = parts[1]::uuid
    and public.election_over_at(e) < now() - make_interval(days => (public.retention_rules() ->> 'speech_days')::int));
end
$$;
revoke execute on function public.election_speech_expired(text) from public, anon;
grant execute on function public.election_speech_expired(text) to authenticated;

-- Removing through the Storage API needs both select and delete.
create policy election_speeches_purge on storage.objects for delete to authenticated
  using (bucket_id = 'election-speeches' and public.has_role('site_admin') and public.election_speech_expired(name));
create policy election_speeches_purge_read on storage.objects for select to authenticated
  using (bucket_id = 'election-speeches' and public.has_role('site_admin') and public.election_speech_expired(name));

-- What the cleanup would clear now: rows per kind, and the files to remove first.
create function public.retention_due()
returns table (kind text, label text, rows int)
language plpgsql stable security definer set search_path = ''
as $$
declare
  r jsonb := public.retention_rules();
  y int := public.retention_first_year();
  y_start timestamptz := make_timestamptz(left(public.academic_year(now()), 4)::int - ((r ->> 'proposal_years')::int - 1), 9, 1, 0, 0, 0, 'America/Toronto');
begin
  if not public.has_role('site_admin') then
    raise exception 'only the IT Director can clear old records' using errcode = '42501';
  end if;
  return query
    select 'budgets', 'Club budgets', (select count(*)::int from public.club_budgets where left(academic_year, 4)::int < y)
    union all select 'transition', 'Transition reports', (select count(*)::int from public.club_transition_reports where left(academic_year, 4)::int < y)
    union all select 'tasks', 'Club task-board tasks', (select count(*)::int from public.club_tasks where left(academic_year, 4)::int < y)
    union all select 'proposals', 'New club proposals', (select count(*)::int from public.club_proposals where submitted_at < y_start)
    union all select 'bookings', 'Room bookings', (select count(*)::int from public.retention_bookings())
    union all select 'nominations', 'Election nominations and platforms', (select count(*)::int from public.election_nominations n
      join public.elections e on e.id = n.election_id
      where public.election_over_at(e) < now() - make_interval(months => (r ->> 'nomination_months')::int))
    union all select 'speeches', 'Election speech recordings', (select count(*)::int from public.election_nominations n
      join public.elections e on e.id = n.election_id
      where n.speech_path is not null and public.election_over_at(e) < now() - make_interval(days => (r ->> 'speech_days')::int))
    union all select 'accounts', 'Accounts not signed in for 3 years', (select count(*)::int from public.retention_stale_accounts());
end
$$;

-- Bookings past their keep period, less any that a kept booking (a recent reschedule or
-- cancellation) still points at, however far back the chain goes.
create function public.retention_bookings() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  with recursive keep as (
    select b.id, b.original_booking_id from public.bookings b
    where not (b.ends_at < now() - make_interval(months => (public.retention_rules() ->> 'booking_months')::int) and b.status <> 'pending')
    union
    select o.id, o.original_booking_id from public.bookings o join keep k on k.original_booking_id = o.id
  )
  select b.id from public.bookings b where b.id not in (select k.id from keep k)
$$;
revoke execute on function public.retention_bookings() from public, anon, authenticated;

-- Accounts that haven't signed in for the keep period, and hold nothing that must stay.
create function public.retention_stale_accounts() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select u.id from auth.users u join public.profiles p on p.id = u.id
  where coalesce(u.last_sign_in_at, u.created_at) < now() - make_interval(years => (public.retention_rules() ->> 'account_years')::int)
    and p.role = 'student' and not p.blocked and p.email <> 'hippoit@uwo.ca'
    and not exists (select 1 from public.club_roster r where r.email = p.email)
    and not exists (select 1 from public.club_board_members m where m.email = p.email)
    and not exists (select 1 from public.allowed_emails a where a.email = p.email)
$$;
revoke execute on function public.retention_stale_accounts() from public, anon, authenticated;

-- The files to remove (through the Storage API, by the page) before the rows go.
create function public.retention_files()
returns table (bucket text, path text)
language plpgsql stable security definer set search_path = ''
as $$
declare r jsonb := public.retention_rules();
begin
  if not public.has_role('site_admin') then
    raise exception 'only the IT Director can clear old records' using errcode = '42501';
  end if;
  return query
    select 'transition-reports'::text, t.document_path from public.club_transition_reports t
      where left(t.academic_year, 4)::int < public.retention_first_year()
    union all
    select 'election-speeches'::text, n.speech_path from public.election_nominations n join public.elections e on e.id = n.election_id
      where n.speech_path is not null and public.election_over_at(e) < now() - make_interval(days => (r ->> 'speech_days')::int);
end
$$;

-- Clear everything past its keep period. Returns what was cleared, as retention_due() counts it.
create function public.retention_clear()
returns table (kind text, label text, rows int)
language plpgsql security definer set search_path = ''
as $$
declare
  r jsonb := public.retention_rules();
  y int := public.retention_first_year();
  y_start timestamptz := make_timestamptz(left(public.academic_year(now()), 4)::int - ((r ->> 'proposal_years')::int - 1), 9, 1, 0, 0, 0, 'America/Toronto');
  n_rows int;
  counts jsonb := '{}';
  stale uuid[];
begin
  if not public.has_role('site_admin') then
    raise exception 'only the IT Director can clear old records' using errcode = '42501';
  end if;

  delete from public.club_budgets where left(academic_year, 4)::int < y;
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('budgets', n_rows);
  delete from public.club_transition_reports where left(academic_year, 4)::int < y;
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('transition', n_rows);
  delete from public.club_tasks where left(academic_year, 4)::int < y;
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('tasks', n_rows);
  delete from public.club_proposals where submitted_at < y_start;
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('proposals', n_rows);

  -- A reschedule or cancellation points at its original booking (on delete restrict), so
  -- delete from the newest end of each chain.
  declare
    total int := 0;
    old_ids uuid[] := array(select public.retention_bookings());
  begin
    loop
      delete from public.bookings b
      where b.id = any (old_ids) and not exists (select 1 from public.bookings c where c.original_booking_id = b.id);
      get diagnostics n_rows = row_count;
      exit when n_rows = 0;
      total := total + n_rows;
    end loop;
    counts := counts || jsonb_build_object('bookings', total);
  end;

  -- Speeches first (their rows stay until the nomination itself is cleared).
  update public.election_nominations n set speech_path = null, speech_uploaded_at = null
  from public.elections e
  where e.id = n.election_id and n.speech_path is not null
    and public.election_over_at(e) < now() - make_interval(days => (r ->> 'speech_days')::int);
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('speeches', n_rows);
  delete from public.election_nominations n using public.elections e
  where e.id = n.election_id and public.election_over_at(e) < now() - make_interval(months => (r ->> 'nomination_months')::int);
  get diagnostics n_rows = row_count; counts := counts || jsonb_build_object('nominations', n_rows);

  stale := array(select public.retention_stale_accounts());
  delete from auth.users where id = any (stale);
  counts := counts || jsonb_build_object('accounts', coalesce(cardinality(stale), 0));

  return query select d.kind, d.label, coalesce((counts ->> d.kind)::int, 0) from (values
    ('budgets', 'Club budgets'), ('transition', 'Transition reports'), ('tasks', 'Club task-board tasks'),
    ('proposals', 'New club proposals'), ('bookings', 'Room bookings'), ('nominations', 'Election nominations and platforms'),
    ('speeches', 'Election speech recordings'), ('accounts', 'Accounts not signed in for 3 years')) d(kind, label);
end
$$;

revoke execute on function public.retention_due(), public.retention_files(), public.retention_clear(),
  public.retention_first_year(), public.election_over_at(public.elections) from public, anon;
grant execute on function public.retention_due(), public.retention_files(), public.retention_clear() to authenticated;

notify pgrst, 'reload schema';
