-- Plan Task 9: bookings and their permissions. Uses its own "pgtap." users.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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
grant all on ids to authenticated;
create function pg_temp.uid(e text) returns uuid language sql as $$ select id from ids where name = e $$;

-- A booking as the signed-in user; extra columns in `more` (jsonb) override the defaults.
create function pg_temp.book(more jsonb default '{}') returns uuid language plpgsql as $$
declare
  b jsonb := jsonb_build_object(
    'user_id', auth.uid(), 'requester_name', 'Sample Student', 'requester_email', 'ignored@uwo.ca',
    'event_title', 'Sample talk', 'starts_at', '2027-03-14T14:00:00Z', 'ends_at', '2027-03-14T15:00:00Z',
    'years_targeted', '{1,2}', 'event_type', 'in_person', 'campus', 'london', 'london_room', 'Any lecture hall',
    'attendees_london', 30) || more;
  i uuid;
begin
  insert into public.bookings select * from jsonb_populate_record(null::public.bookings, b || jsonb_build_object('id', gen_random_uuid(), 'created_at', now(), 'status', coalesce(b->>'status', 'pending'), 'list_on_calendar', coalesce((b->>'list_on_calendar')::boolean, false), 'link_campuses', false, 'online_link', false, 'request_type', coalesce(b->>'request_type', 'new')))
  returning id into i;
  return i;
end $$;

insert into ids values ('pgtap.student1@meds.uwo.ca', pg_temp.mk('pgtap.student1@meds.uwo.ca', 'student'));
select pg_temp.mk('pgtap.student2@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.booking@uwo.ca', 'booking_admin');

-- Inserts
select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
insert into ids values ('s1', pg_temp.book());
select is((select count(*)::int from public.bookings where id = (select id from ids where name = 's1')), 1, 'student1 books a room');
select is((select requester_email from public.bookings where id = (select id from ids where name = 's1')), 'pgtap.student1@meds.uwo.ca',
  'the requester email comes from the profile');
select throws_ok($$select pg_temp.book('{"status": "confirmed"}')$$, '42501', null, 'a student cannot insert a confirmed booking');
select throws_ok($$select pg_temp.book('{"ends_at": "2027-03-14T14:00:00Z"}')$$, '23514', null, 'the end must be after the start');
select throws_ok($$select pg_temp.book('{"years_targeted": "{5}"}')$$, '23514', null, 'years are 1 to 4');

reset role;
select pg_temp.act_as('pgtap.student2@meds.uwo.ca');
insert into ids values ('s2', pg_temp.book());
select is((select count(*)::int from public.bookings where user_id = pg_temp.uid('pgtap.student1@meds.uwo.ca')), 0,
  'student2 sees none of student1''s bookings');

-- Decisions
reset role;
select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select is_empty($$update public.bookings set status = 'confirmed' where id = (select id from ids where name = 's1') returning 1$$,
  'student1 cannot confirm their own booking');
reset role;
select pg_temp.act_as('pgtap.booking@uwo.ca');
select results_eq($$with u as (update public.bookings set status = 'confirmed', decided_by = auth.uid(), decided_at = now()
  where id in (select id from ids where name in ('s1', 's2')) returning 1) select count(*)::int from u$$, $$values (2)$$, 'the booking admin confirms');

-- Reschedules and cancellations
reset role;
select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select throws_ok(format($$select pg_temp.book('{"request_type": "reschedule", "original_date": "2027-03-14", "original_booking_id": "%s"}')$$, (select id from ids where name = 's2')),
  '42501', null, 'a reschedule of someone else''s booking is refused');
select lives_ok(format($$select pg_temp.book('{"request_type": "cancellation", "original_date": "2027-03-14", "original_booking_id": "%s"}')$$, (select id from ids where name = 's1')),
  'a cancellation of my own confirmed booking is accepted');
select throws_ok($$select pg_temp.book('{"request_type": "reschedule"}')$$, '23514', null, 'a reschedule gives the original booking''s date');

-- Taking a booking off the calendar
select lives_ok(format($$select public.booking_unlist('%s')$$, (select id from ids where name = 's1')),
  'student1 takes their own booking off the calendar');
select throws_ok(format($$select public.booking_unlist('%s')$$, (select id from ids where name = 's2')),
  '42501', null, 'student1 cannot unlist student2''s booking');

-- Deleting the account keeps the record
reset role;
delete from auth.users where id = pg_temp.uid('pgtap.student1@meds.uwo.ca');
select results_eq($$select user_id, requester_email from public.bookings where id = (select id from ids where name = 's1')$$,
  $$values (null::uuid, 'pgtap.student1@meds.uwo.ca'::text)$$, 'deleting the account keeps the booking and its email');

select * from finish();
rollback;
