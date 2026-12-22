-- Plan Task 9: room bookings. Students ask (insert, always pending); Western's Facilities
-- Assistance (booking_admin) and the IT Director decide. Kept permanently for the council's
-- records: no deletion policy and no cleanup job. The name and email stay on the row, so a
-- past booking stays in the record after the requester's account is deleted.
-- Builder calls: emails are normalised text (not citext); the requester's email is taken from
-- their profile on insert, so it can't name someone else; the Windsor room list is checked by
-- the form (Task 10), not here, so imported old records (Task 19) with other rooms still fit.

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  requester_name text not null check (length(requester_name) between 1 and 200),
  requester_email text not null check (requester_email = public.normalise_email(requester_email)),
  request_type text not null default 'new' check (request_type in ('new', 'reschedule', 'cancellation')),
  original_booking_id uuid references public.bookings (id) on delete restrict,
  club_id uuid references public.clubs (id) on delete set null,
  event_title text not null check (length(event_title) between 1 and 200),
  promo_description text check (length(promo_description) <= 5000),
  public_description text check (length(public_description) <= 5000),
  list_on_calendar boolean not null default false,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  years_targeted int[] not null default '{}' check (years_targeted <@ '{1,2,3,4}'::int[]),
  event_type text not null check (event_type in ('in_person', 'zoom_only')),
  campus text not null check (campus in ('london', 'windsor', 'both')),
  link_campuses boolean not null default false,
  online_link boolean not null default false,
  zoom_link text check (length(zoom_link) <= 2000),
  london_room text check (length(london_room) <= 500),
  windsor_room text check (length(windsor_room) <= 500),
  confirmed_rooms text check (length(confirmed_rooms) <= 500),
  attendees_london int check (attendees_london >= 0),
  attendees_windsor int check (attendees_windsor >= 0),
  private_notes text check (length(private_notes) <= 5000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined')),
  decision_note text check (length(decision_note) <= 5000),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint bookings_time_order check (ends_at > starts_at),
  constraint bookings_original check ((request_type = 'new') = (original_booking_id is null))
);

create index bookings_user_id on public.bookings (user_id);
create index bookings_status_starts on public.bookings (status, starts_at);
create index bookings_original on public.bookings (original_booking_id);

-- On a student's insert: their email from the profile, and a reschedule or cancellation must
-- point at their own confirmed booking. Security definer so it can read that booking even
-- when RLS would hide it; it only reads.
create function public.bookings_before_insert() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null then
    new.requester_email := coalesce((select p.email from public.profiles p where p.id = new.user_id), new.requester_email);
  end if;
  if new.original_booking_id is not null and not exists (
    select 1 from public.bookings b
    where b.id = new.original_booking_id and b.status = 'confirmed'
      and b.user_id is not distinct from new.user_id and b.user_id is not null
  ) then
    raise exception 'a reschedule or cancellation must be for your own confirmed booking' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger bookings_before_insert
before insert on public.bookings
for each row execute function public.bookings_before_insert();

alter table public.bookings enable row level security;

create policy bookings_insert on public.bookings for insert to authenticated
  with check (
    user_id = auth.uid() and public.current_app_role() is not null
    and status = 'pending' and decided_by is null and decided_at is null and decision_note is null
    and confirmed_rooms is null
  );
create policy bookings_select on public.bookings for select to authenticated
  using (user_id = auth.uid() or public.has_role('booking_admin', 'site_admin'));
create policy bookings_update on public.bookings for update to authenticated
  using (public.has_role('booking_admin', 'site_admin'))
  with check (public.has_role('booking_admin', 'site_admin'));

revoke all on public.bookings from anon;

-- The requester takes their own booking off the calendar at once, without waiting for
-- Facilities Assistance. Releasing the room still needs a cancellation request. Task 11
-- cancels the matching event.
create function public.booking_unlist(booking uuid) returns void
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
end
$$;

revoke execute on function public.booking_unlist(uuid) from public, anon;
grant execute on function public.booking_unlist(uuid) to authenticated;
revoke execute on function public.bookings_before_insert() from public, anon, authenticated;

-- Let the Supabase API see the new table straight away.
notify pgrst, 'reload schema';
