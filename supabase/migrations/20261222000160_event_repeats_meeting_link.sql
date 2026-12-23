-- Repeating events and a meeting link: Zoom, Teams, Google Meet or any other service (Noor, 2026-12-22).
--   - A repeating event is one row per occurrence, linked by series_id, so the calendar, the
--     home page and the .ics feed read it like any other event. `repeats` and `repeat_until`
--     describe the series for people; the rows are what counts.
--   - meeting_url: an optional https link, shown as "Join the meeting". Location may stay blank.
--   - The calendar editor can change or cancel "this and following" occurrences of a series.

alter table public.events
  add column series_id uuid,
  add column repeats text check (repeats in ('daily', 'weekly', 'biweekly', 'monthly')),
  add column repeat_until date,
  add column meeting_url text not null default ''
    check (length(meeting_url) <= 500 and (meeting_url = '' or meeting_url ~ '^https://[^[:space:]]+$')),
  add constraint events_series check ((series_id is null) = (repeats is null));

create index events_series on public.events (series_id, starts_at) where series_id is not null;

-- Keeps repeat_until on every row of a series at the date of its last scheduled occurrence.
create function public.event_series_until(p_series uuid) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  last date := (select max((x.starts_at at time zone 'America/Toronto')::date) from public.events x
                where x.series_id = p_series and x.status = 'scheduled');
begin
  if last is not null then
    update public.events x set repeat_until = last
    where x.series_id = p_series and x.repeat_until is distinct from last;
  end if;
end
$$;

-- "This and following": changes event p_event and every later occurrence of its series. The
-- times move by the same amount (in Toronto wall time, so a weekly 6 p.m. stays 6 p.m. across
-- a clock change) and every occurrence gets the new length.
create function public.event_series_edit(
  p_event uuid, p_title text, p_description text, p_starts timestamptz, p_ends timestamptz,
  p_location text, p_meeting_url text, p_campuses public.campus[], p_categories text[]
) returns int
language plpgsql security invoker set search_path = ''
as $$
declare
  e public.events;
  shift interval;
  len interval;
  n int;
begin
  if not public.can_edit_calendar() then raise exception 'only calendar editors' using errcode = '42501'; end if;
  select * into e from public.events x where x.id = p_event;
  if not found or e.series_id is null then raise exception 'not a repeating event' using errcode = 'P0002'; end if;
  shift := (p_starts at time zone 'America/Toronto') - (e.starts_at at time zone 'America/Toronto');
  len := (p_ends at time zone 'America/Toronto') - (p_starts at time zone 'America/Toronto');
  update public.events x set
    title = p_title, description = p_description, location = p_location, meeting_url = p_meeting_url,
    campuses = p_campuses, categories = p_categories,
    starts_at = ((x.starts_at at time zone 'America/Toronto') + shift) at time zone 'America/Toronto',
    ends_at = ((x.starts_at at time zone 'America/Toronto') + shift + len) at time zone 'America/Toronto'
  where x.series_id = e.series_id and x.starts_at >= e.starts_at;
  get diagnostics n = row_count;
  perform public.event_series_until(e.series_id);
  return n;
end
$$;

-- "This and following": cancels or restores event p_event and every later occurrence.
create function public.event_series_status(p_event uuid, p_status text) returns int
language plpgsql security invoker set search_path = ''
as $$
declare
  e public.events;
  n int;
begin
  if not public.can_edit_calendar() then raise exception 'only calendar editors' using errcode = '42501'; end if;
  if p_status not in ('scheduled', 'cancelled') then raise exception 'scheduled or cancelled' using errcode = '22023'; end if;
  select * into e from public.events x where x.id = p_event;
  if not found or e.series_id is null then raise exception 'not a repeating event' using errcode = 'P0002'; end if;
  update public.events x set status = p_status
  where x.series_id = e.series_id and x.starts_at >= e.starts_at and x.status <> p_status;
  get diagnostics n = row_count;
  perform public.event_series_until(e.series_id);
  return n;
end
$$;

revoke execute on function public.event_series_until(uuid) from public, anon;
revoke execute on function public.event_series_edit(uuid, text, text, timestamptz, timestamptz, text, text, public.campus[], text[]) from public, anon;
revoke execute on function public.event_series_status(uuid, text) from public, anon;
grant execute on function public.event_series_until(uuid) to authenticated;
grant execute on function public.event_series_edit(uuid, text, text, timestamptz, timestamptz, text, text, public.campus[], text[]) to authenticated;
grant execute on function public.event_series_status(uuid, text) to authenticated;

notify pgrst, 'reload schema';
