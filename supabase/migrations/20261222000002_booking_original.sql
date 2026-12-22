-- Plan Task 10, with Facilities Assistance's feedback (2026-12-22): reschedule and
-- cancellation requests are often sent by someone other than the original booker, or with
-- a changed title, so the form asks for the original booking's date (required) and its time
-- and room (optional). Picking one of your own confirmed bookings stays optional; when one is
-- picked, the insert trigger still checks it is yours and confirmed.
alter table public.bookings
  add column original_date date,
  add column original_time text check (length(original_time) <= 20),
  add column original_room text check (length(original_room) <= 500);

alter table public.bookings drop constraint bookings_original;
alter table public.bookings add constraint bookings_original check (
  case when request_type = 'new' then original_booking_id is null and original_date is null
       else original_date is not null end
);

-- The booking form reads the Facilities Assistance list for the chosen campus through this
-- (notification_recipients is readable only by booking admins and the IT Director). "both"
-- gives each address once. An empty result means no staff email; the booking is still saved.
create function public.booking_recipients(p_campus text) returns setof text
language sql stable security definer set search_path = ''
as $$
  select distinct email from public.notification_recipients
  where list = any (case p_campus
    when 'london' then array['booking_london']
    when 'windsor' then array['booking_windsor']
    when 'both' then array['booking_london', 'booking_windsor']
    else array[]::text[] end)
$$;

revoke execute on function public.booking_recipients(text) from public, anon;
grant execute on function public.booking_recipients(text) to authenticated;

notify pgrst, 'reload schema';
