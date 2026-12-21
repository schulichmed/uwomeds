-- Plan Task 8: who the site emails for each kind of notice. Booking requests go to Western's
-- Facilities Assistance for that campus (booking_london, booking_windsor), never to the IT
-- Director; an empty list sends nothing and the admin pages warn until an address is added.
-- Builder call: emails are normalised lowercase text, like profiles (not citext).
-- No addresses are added here: the real Facilities Assistance addresses go in on
-- /admin/recipients at the switch-over, so beta test bookings never reach them.

create table public.notification_recipients (
  id uuid primary key default gen_random_uuid(),
  list text not null check (list in ('booking_london', 'booking_windsor', 'club_event', 'contact', 'research')),
  email text not null check (email = public.normalise_email(email) and email ~ '^[^@]+@[^@]+\.[^@]+$'),
  added_by uuid references auth.users (id) on delete set null default auth.uid(),
  added_at timestamptz not null default now(),
  unique (list, email)
);

alter table public.notification_recipients enable row level security;

-- Booking admins see who gets their notices; only the IT Director changes the lists.
create policy notification_recipients_select on public.notification_recipients for select to authenticated
  using (public.has_role('booking_admin', 'site_admin'));
create policy notification_recipients_insert on public.notification_recipients for insert to authenticated
  with check (public.has_role('site_admin'));
create policy notification_recipients_update on public.notification_recipients for update to authenticated
  using (public.has_role('site_admin')) with check (public.has_role('site_admin'));
create policy notification_recipients_delete on public.notification_recipients for delete to authenticated
  using (public.has_role('site_admin'));

revoke all on public.notification_recipients from anon;

-- Let the Supabase API see the new table straight away.
notify pgrst, 'reload schema';
