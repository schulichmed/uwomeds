-- Plan Task 11 (rewritten 2026-12-20): Facilities Assistance confirms rooms on the site after
-- booking them in Outlook, and a public events calendar fills itself from confirmed bookings.
-- The calendar editor (calendar_editor, page_editor or site_admin) can change anything by hand.
--
-- Bookings:
--   - a "both" booking needs a Confirm from each campus (london_confirmed_at, windsor_confirmed_at);
--     it is confirmed, and listed, after the second. A Decline from either campus declines it.
--   - Facilities Assistance can also cancel or move a confirmed booking themselves (official
--     curriculum takes precedence). A cancelled booking gets status 'cancelled'.
--   - A confirmed reschedule moves the original booking (times and rooms) and its event; a
--     confirmed cancellation cancels both. When the request didn't pick its original booking,
--     Facilities Assistance picks it on the Confirm page.
-- Events:
--   - public: scheduled events, and events cancelled in the last 30 days (so subscribed apps
--     remove them).
--   - every change bumps `sequence` and keeps the earlier version in event_history.
--   - a hand edit sets edited_by_hand; a later reschedule then keeps the title and description.

alter table public.bookings
  add column london_confirmed_at timestamptz,
  add column windsor_confirmed_at timestamptz;

alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check
  check (status in ('pending', 'confirmed', 'declined', 'cancelled'));

create function public.can_edit_calendar() returns boolean
language sql stable security definer set search_path = ''
as $$ select public.has_role('calendar_editor', 'page_editor', 'site_admin') $$;

grant execute on function public.can_edit_calendar() to anon, authenticated;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid unique references public.bookings (id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  description text not null default '' check (length(description) <= 5000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text not null default '' check (length(location) <= 500),
  campuses public.campus[] not null check (cardinality(campuses) between 1 and 2),
  club_id uuid references public.clubs (id) on delete set null,
  categories text[] not null default '{council}',
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  sequence int not null default 0,
  edited_by_hand boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  constraint events_time_order check (ends_at > starts_at)
);

create index events_starts on public.events (starts_at);

create table public.event_history (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events (id) on delete cascade,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null,
  before jsonb not null
);

create index event_history_event on public.event_history (event_id, changed_at desc);

-- Every write: who and when, a bumped sequence and the earlier version on update. Writes that
-- don't come from a booking decision are hand edits, and can't attach or detach a booking.
create function public.events_before_write() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  by_booking boolean := coalesce(current_setting('app.booking_sync', true), '') = 'on';
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'UPDATE' then
    new.sequence := old.sequence + 1;
    new.created_at := old.created_at;
    if not by_booking then new.booking_id := old.booking_id; end if;
    insert into public.event_history (event_id, changed_by, before) values (old.id, auth.uid(), to_jsonb(old));
  else
    new.sequence := 0;
    if not by_booking then new.booking_id := null; end if;
  end if;
  if not by_booking then new.edited_by_hand := true; end if;
  return new;
end
$$;

create trigger events_before_write
before insert or update on public.events
for each row execute function public.events_before_write();

revoke execute on function public.events_before_write() from public, anon, authenticated;

alter table public.events enable row level security;
alter table public.event_history enable row level security;

create policy events_select on public.events for select to anon, authenticated
  using (status = 'scheduled' or updated_at > now() - interval '30 days' or public.can_edit_calendar());
create policy events_insert on public.events for insert to authenticated
  with check (public.can_edit_calendar());
create policy events_update on public.events for update to authenticated
  using (public.can_edit_calendar()) with check (public.can_edit_calendar());
create policy event_history_select on public.event_history for select to authenticated
  using (public.can_edit_calendar());

revoke all on public.events from anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update on public.events to authenticated;
revoke all on public.event_history from anon, authenticated;
grant select on public.event_history to authenticated;

-- ---------- Booking to calendar (internal; called by the functions below) ----------

-- Where the event is: the rooms Facilities Assistance booked, else the rooms asked for.
create function public.booking_location(b public.bookings) returns text
language sql immutable set search_path = ''
as $$
  select left(case
    when b.event_type = 'zoom_only' then 'Online (Zoom)'
    else coalesce(nullif(btrim(b.confirmed_rooms), ''), concat_ws('; ', nullif(b.london_room, ''), nullif(b.windsor_room, '')))
  end, 500)
$$;

create function public.booking_campuses(c text) returns public.campus[]
language sql immutable set search_path = ''
as $$ select case c when 'both' then array['london', 'windsor']::public.campus[] else array[c]::public.campus[] end $$;

-- Lists a confirmed booking (`b`) as the event of booking `target` (itself, or the original
-- of a reschedule), or moves that event if it exists. Keeps a hand-edited title and text.
create function public.booking_event_put(target uuid, b public.bookings) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  cats text[] := coalesce((select array(select unnest(c.categories)::text) from public.clubs c where c.id = b.club_id), array['council']);
begin
  perform set_config('app.booking_sync', 'on', true);
  if exists (select 1 from public.events e where e.booking_id = target) then
    update public.events e set
      starts_at = b.starts_at, ends_at = b.ends_at, location = public.booking_location(b),
      campuses = public.booking_campuses(b.campus), status = 'scheduled',
      title = case when e.edited_by_hand then e.title else b.event_title end,
      description = case when e.edited_by_hand then e.description else coalesce(b.public_description, '') end
    where e.booking_id = target;
  elsif b.list_on_calendar then
    insert into public.events (booking_id, title, description, starts_at, ends_at, location, campuses, club_id, categories)
    values (target, b.event_title, coalesce(b.public_description, ''), b.starts_at, b.ends_at, public.booking_location(b),
            public.booking_campuses(b.campus), b.club_id, case when cardinality(cats) = 0 then array['club'] else cats end)
    on conflict (booking_id) do nothing;
  end if;
  perform set_config('app.booking_sync', '', true);
end
$$;

create function public.booking_event_cancel(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('app.booking_sync', 'on', true);
  update public.events set status = 'cancelled' where booking_id = target and status <> 'cancelled';
  perform set_config('app.booking_sync', '', true);
end
$$;

-- What a confirmed booking does to the calendar and to its original booking.
create function public.booking_apply(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings x where x.id = p_id;
  if b.request_type = 'new' then
    perform public.booking_event_put(b.id, b);
  elsif b.original_booking_id is not null then
    if b.request_type = 'cancellation' then
      update public.bookings x set status = 'cancelled' where x.id = b.original_booking_id and x.status = 'confirmed';
      perform public.booking_event_cancel(b.original_booking_id);
    else
      update public.bookings x set starts_at = b.starts_at, ends_at = b.ends_at,
        confirmed_rooms = coalesce(nullif(b.confirmed_rooms, ''), public.booking_location(b))
      where x.id = b.original_booking_id;
      perform public.booking_event_put(b.original_booking_id, b);
    end if;
  end if;
end
$$;

revoke execute on function public.booking_location(public.bookings) from public, anon;
revoke execute on function public.booking_campuses(text) from public, anon;
revoke execute on function public.booking_event_put(uuid, public.bookings) from public, anon, authenticated;
revoke execute on function public.booking_event_cancel(uuid) from public, anon, authenticated;
revoke execute on function public.booking_apply(uuid) from public, anon, authenticated;

-- ---------- Facilities Assistance's decisions ----------

create function public.booking_admin_check() returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_role('booking_admin', 'site_admin') then
    raise exception 'only booking admins can decide bookings' using errcode = '42501';
  end if;
end
$$;

-- Confirm (after booking the room in Outlook) or decline a pending request. For a "both"
-- booking, p_campus says which campus is confirming (null confirms both at once). Returns the
-- booking's status afterwards: still 'pending' while a "both" booking waits for the other
-- campus. Confirming again changes nothing, so a double click can't list an event twice.
create function public.booking_decide(
  p_booking uuid, p_decision text, p_campus text default null, p_rooms text default null,
  p_note text default null, p_original uuid default null
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
  rooms text := nullif(btrim(coalesce(p_rooms, '')), '');
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform public.booking_admin_check();
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'no such booking' using errcode = 'P0002'; end if;
  if p_decision not in ('confirm', 'decline') then raise exception 'confirm or decline' using errcode = '22023'; end if;
  if b.status = 'confirmed' and p_decision = 'confirm' then return b.status; end if;
  if b.status <> 'pending' then raise exception 'this booking was already decided' using errcode = '55000'; end if;

  if p_decision = 'decline' then
    update public.bookings set status = 'declined', decision_note = note, decided_by = auth.uid(), decided_at = now()
    where id = p_booking;
    return 'declined';
  end if;

  -- A reschedule or cancellation that didn't pick its original booking: Facilities Assistance picks it.
  if b.request_type <> 'new' and b.original_booking_id is null and p_original is not null then
    if not exists (select 1 from public.bookings o where o.id = p_original and o.status = 'confirmed' and o.request_type = 'new') then
      raise exception 'the original booking must be a confirmed booking' using errcode = '22023';
    end if;
    b.original_booking_id := p_original;
  end if;

  if b.campus in ('london', 'both') and (p_campus is null or p_campus = 'london' or b.campus = 'london') then
    b.london_confirmed_at := coalesce(b.london_confirmed_at, now());
  end if;
  if b.campus in ('windsor', 'both') and (p_campus is null or p_campus = 'windsor' or b.campus = 'windsor') then
    b.windsor_confirmed_at := coalesce(b.windsor_confirmed_at, now());
  end if;
  if rooms is not null then
    b.confirmed_rooms := left(case when b.confirmed_rooms is null or b.confirmed_rooms = rooms then rooms else b.confirmed_rooms || '; ' || rooms end, 500);
  end if;
  if note is not null then
    b.decision_note := left(case when b.decision_note is null then note else b.decision_note || E'\n' || note end, 5000);
  end if;

  if (b.campus <> 'windsor' and b.london_confirmed_at is null) or (b.campus <> 'london' and b.windsor_confirmed_at is null) then
    update public.bookings set london_confirmed_at = b.london_confirmed_at, windsor_confirmed_at = b.windsor_confirmed_at,
      confirmed_rooms = b.confirmed_rooms, decision_note = b.decision_note, original_booking_id = b.original_booking_id
    where id = p_booking;
    return 'pending';
  end if;

  update public.bookings set status = 'confirmed', london_confirmed_at = b.london_confirmed_at,
    windsor_confirmed_at = b.windsor_confirmed_at, confirmed_rooms = b.confirmed_rooms, decision_note = b.decision_note,
    original_booking_id = b.original_booking_id, decided_by = auth.uid(), decided_at = now()
  where id = p_booking;
  perform public.booking_apply(p_booking);
  return 'confirmed';
end
$$;

-- Facilities Assistance cancels a confirmed booking (for example when official curriculum
-- needs the room). Its event is cancelled.
create function public.booking_cancel(p_booking uuid, p_note text default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.booking_admin_check();
  update public.bookings set status = 'cancelled',
    decision_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), decision_note), decided_by = auth.uid(), decided_at = now()
  where id = p_booking and status = 'confirmed' and request_type = 'new';
  if not found then raise exception 'only a confirmed booking can be cancelled' using errcode = '55000'; end if;
  perform public.booking_event_cancel(p_booking);
end
$$;

-- Facilities Assistance moves a confirmed booking to a new time (and rooms). Its event moves.
create function public.booking_move(p_booking uuid, p_starts timestamptz, p_ends timestamptz, p_rooms text default null, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
begin
  perform public.booking_admin_check();
  update public.bookings set starts_at = p_starts, ends_at = p_ends,
    confirmed_rooms = coalesce(nullif(btrim(coalesce(p_rooms, '')), ''), confirmed_rooms),
    decision_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), decision_note), decided_by = auth.uid(), decided_at = now()
  where id = p_booking and status = 'confirmed' and request_type = 'new'
  returning * into b;
  if not found then raise exception 'only a confirmed booking can be moved' using errcode = '55000'; end if;
  perform public.booking_event_put(p_booking, b);
end
$$;

revoke execute on function public.booking_admin_check() from public, anon, authenticated;
revoke execute on function public.booking_decide(uuid, text, text, text, text, uuid) from public, anon;
revoke execute on function public.booking_cancel(uuid, text) from public, anon;
revoke execute on function public.booking_move(uuid, timestamptz, timestamptz, text, text) from public, anon;
grant execute on function public.booking_decide(uuid, text, text, text, text, uuid) to authenticated;
grant execute on function public.booking_cancel(uuid, text) to authenticated;
grant execute on function public.booking_move(uuid, timestamptz, timestamptz, text, text) to authenticated;

-- The requester takes their booking off the calendar at once (plan Task 9): now also
-- cancels its event. Releasing the room still needs a cancellation request.
create or replace function public.booking_unlist(booking uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.current_app_role() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  update public.bookings set list_on_calendar = false
  where id = booking and user_id = auth.uid();
  if not found then
    raise exception 'not your booking' using errcode = '42501';
  end if;
  perform public.booking_event_cancel(booking);
end
$$;

notify pgrst, 'reload schema';
