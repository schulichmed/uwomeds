-- Plan Task 11: Facilities Assistance's decisions and the events calendar. Own "pgtap." users,
-- fake bookings only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

create function pg_temp.mk(e text, r public.app_role) returns uuid language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (i, e);
  update public.profiles set role = r where id = i;
  return i;
end $$;

create function pg_temp.act_as(e text) returns void language plpgsql as $$
declare u uuid := (select id from public.profiles where email = public.normalise_email(e));
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated, anon;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;

create function pg_temp.book(more jsonb default '{}') returns uuid language plpgsql as $$
declare
  b jsonb := jsonb_build_object(
    'user_id', auth.uid(), 'requester_name', 'Sample Student', 'requester_email', 'ignored@uwo.ca',
    'event_title', 'Sample talk', 'public_description', 'A fake talk', 'starts_at', '2027-03-14T14:00:00Z',
    'ends_at', '2027-03-14T15:00:00Z', 'years_targeted', '{1}', 'event_type', 'in_person', 'campus', 'london',
    'london_room', 'Any lecture hall', 'attendees_london', 30, 'list_on_calendar', true) || more;
  i uuid;
begin
  insert into public.bookings select * from jsonb_populate_record(null::public.bookings, b || jsonb_build_object('id', gen_random_uuid(), 'created_at', now(), 'status', 'pending', 'link_campuses', false, 'online_link', false, 'request_type', coalesce(b->>'request_type', 'new')))
  returning id into i;
  return i;
end $$;

select pg_temp.mk('pgtap.cal.student1@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.cal.booking@uwo.ca', 'booking_admin');
select pg_temp.mk('pgtap.cal.editor@meds.uwo.ca', 'calendar_editor');
select pg_temp.mk('pgtap.cal.pages@meds.uwo.ca', 'page_editor');
select pg_temp.mk('pgtap.cal.it@uwo.ca', 'site_admin');

-- Student1's requests.
select pg_temp.act_as('pgtap.cal.student1@meds.uwo.ca');
insert into ids values ('listed', pg_temp.book());
insert into ids values ('quiet', pg_temp.book('{"list_on_calendar": false, "public_description": null}'));
insert into ids values ('both', pg_temp.book('{"campus": "both", "windsor_room": "MEB 1115 (holds 47)", "attendees_windsor": 10}'));
insert into ids values ('declined', pg_temp.book());
select throws_ok(format($$select public.booking_decide('%s', 'confirm')$$, pg_temp.id('listed')), '42501', null,
  'a student cannot confirm a booking');

-- Facilities Assistance confirms.
reset role;
select pg_temp.act_as('pgtap.cal.booking@uwo.ca');
select is(public.booking_decide(pg_temp.id('listed'), 'confirm', null, 'MSB 146'), 'confirmed', 'confirming a London booking confirms it');
select is(public.booking_decide(pg_temp.id('listed'), 'confirm', null, 'MSB 146'), 'confirmed', 'confirming again is harmless');
select is((select count(*)::int from public.events where booking_id = pg_temp.id('listed')), 1, 'confirm is idempotent: one event');
select is((select location from public.events where booking_id = pg_temp.id('listed')), 'MSB 146', 'the event is in the rooms booked');
select is((select categories from public.events where booking_id = pg_temp.id('listed')), array['council'], 'no club: the council category');
select is(public.booking_decide(pg_temp.id('quiet'), 'confirm'), 'confirmed', 'an unlisted booking is confirmed');
select is((select count(*)::int from public.events where booking_id = pg_temp.id('quiet')), 0, 'a booking not listed makes no event');

select is(public.booking_decide(pg_temp.id('both'), 'confirm', 'london', 'MSB 146'), 'pending', 'a both-campus booking waits for Windsor');
select is((select count(*)::int from public.events where booking_id = pg_temp.id('both')), 0, 'and is not listed yet');
select is(public.booking_decide(pg_temp.id('both'), 'confirm', 'windsor', 'MEB 1115'), 'confirmed', 'Windsor''s confirm completes it');
select is((select campuses::text from public.events where booking_id = pg_temp.id('both')), '{london,windsor}', 'listed for both campuses');
select is((select confirmed_rooms from public.bookings where id = pg_temp.id('both')), 'MSB 146; MEB 1115', 'both campuses'' rooms are kept');

select is(public.booking_decide(pg_temp.id('declined'), 'decline', null, null, 'Room taken'), 'declined', 'decline with a note');
select is((select count(*)::int from public.events where booking_id = pg_temp.id('declined')), 0, 'a declined booking makes no event');

-- Anyone reads scheduled events; students can't write them.
reset role;
set local role anon;
select ok((select count(*) from public.events where booking_id = pg_temp.id('listed')) = 1, 'signed out, the event is visible');
reset role;
select pg_temp.act_as('pgtap.cal.student1@meds.uwo.ca');
select throws_ok($$insert into public.events (title, starts_at, ends_at, campuses) values ('x', now(), now() + interval '1 hour', '{london}')$$,
  '42501', null, 'a student cannot add an event');
select is_empty(format($$update public.events set title = 'Hacked' where booking_id = '%s' returning 1$$, pg_temp.id('listed')),
  'a student cannot change an event');

-- Hand edits.
reset role;
select pg_temp.act_as('pgtap.cal.booking@uwo.ca');
select throws_ok($$insert into public.events (title, starts_at, ends_at, campuses) values ('x', now(), now() + interval '1 hour', '{london}')$$,
  '42501', null, 'a booking admin cannot edit the calendar by hand');
reset role;
select pg_temp.act_as('pgtap.cal.editor@meds.uwo.ca');
select lives_ok($$insert into public.events (title, starts_at, ends_at, campuses) values ('Fake Windsor social', '2027-04-01T22:00Z', '2027-04-01T23:00Z', '{windsor}')$$,
  'the calendar editor adds an event');
select lives_ok(format($$update public.events set title = 'Renamed by hand' where booking_id = '%s'$$, pg_temp.id('listed')),
  'the calendar editor renames a booked event');
reset role;
select pg_temp.act_as('pgtap.cal.pages@meds.uwo.ca');
select results_eq($$with u as (update public.events set description = 'Page editor edit' where title = 'Fake Windsor social' returning 1) select count(*)::int from u$$,
  $$values (1)$$, 'a page editor can edit the calendar too');
reset role;
select is((select count(*)::int from public.event_history h join public.events e on e.id = h.event_id where e.booking_id = pg_temp.id('listed')), 1,
  'every edit keeps one earlier version');

-- A confirmed reschedule moves the event and keeps the hand-edited title.
select pg_temp.act_as('pgtap.cal.student1@meds.uwo.ca');
insert into ids values ('move', pg_temp.book(format('{"request_type": "reschedule", "original_date": "2027-03-14", "original_booking_id": "%s", "event_title": "New title", "starts_at": "2027-03-21T14:00:00Z", "ends_at": "2027-03-21T15:00:00Z"}', pg_temp.id('listed'))::jsonb));
reset role;
select pg_temp.act_as('pgtap.cal.booking@uwo.ca');
select public.booking_decide(pg_temp.id('move'), 'confirm', null, 'MSB 148');
select is((select (title, starts_at, location)::text from public.events where booking_id = pg_temp.id('listed')),
  ('Renamed by hand', '2027-03-21T14:00:00Z'::timestamptz, 'MSB 148')::text, 'a reschedule moves the event and keeps the hand-edited title');

-- Unlisting, and a confirmed cancellation, cancel the event.
reset role;
select pg_temp.act_as('pgtap.cal.student1@meds.uwo.ca');
select public.booking_unlist(pg_temp.id('both'));
select is((select status from public.events where booking_id = pg_temp.id('both')), 'cancelled', 'taking a booking off the calendar cancels its event');
insert into ids values ('cancel', pg_temp.book(format('{"request_type": "cancellation", "original_date": "2027-03-14", "original_booking_id": "%s"}', pg_temp.id('listed'))::jsonb));
reset role;
select pg_temp.act_as('pgtap.cal.booking@uwo.ca');
select public.booking_decide(pg_temp.id('cancel'), 'confirm');
select is((select (e.status, e.sequence > 1, b.status)::text from public.events e join public.bookings b on b.id = e.booking_id where e.booking_id = pg_temp.id('listed')),
  ('cancelled', true, 'cancelled')::text, 'a confirmed cancellation cancels the event and the booking');

select * from finish();
rollback;
