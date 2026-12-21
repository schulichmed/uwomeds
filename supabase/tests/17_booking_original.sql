-- Plan Task 10: reschedules and cancellations give the original booking's date (Facilities
-- Assistance, 2026-12-22), and the form reads its recipients through booking_recipients().
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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

create function pg_temp.book(more jsonb default '{}') returns uuid language plpgsql as $$
declare
  b jsonb := jsonb_build_object(
    'user_id', auth.uid(), 'requester_name', 'Sample Student', 'requester_email', 'ignored@uwo.ca',
    'event_title', 'Sample talk', 'starts_at', '2027-03-14T14:00:00Z', 'ends_at', '2027-03-14T15:00:00Z',
    'years_targeted', '{1,2}', 'event_type', 'in_person', 'campus', 'london', 'london_room', 'Any lecture hall',
    'attendees_london', 30) || more;
  i uuid;
begin
  insert into public.bookings select * from jsonb_populate_record(null::public.bookings, b || jsonb_build_object('id', gen_random_uuid(), 'created_at', now(), 'status', 'pending', 'list_on_calendar', false, 'link_campuses', false, 'online_link', false, 'request_type', coalesce(b->>'request_type', 'new')))
  returning id into i;
  return i;
end $$;

select pg_temp.mk('pgtap.orig1@meds.uwo.ca', 'student');
delete from public.notification_recipients where list in ('booking_london', 'booking_windsor');
insert into public.notification_recipients (list, email) values
  ('booking_london', 'pgtap.london@uwo.ca'), ('booking_london', 'pgtap.shared@uwo.ca'),
  ('booking_windsor', 'pgtap.windsor@uwo.ca'), ('booking_windsor', 'pgtap.shared@uwo.ca');

select pg_temp.act_as('pgtap.orig1@meds.uwo.ca');
select lives_ok($$select pg_temp.book('{"request_type": "reschedule", "original_date": "2027-02-01", "original_time": "11:30", "original_room": "MSB 146"}')$$,
  'a reschedule of a booking someone else made is accepted with its original date');
select lives_ok($$select pg_temp.book('{"request_type": "cancellation", "original_date": "2027-02-01"}')$$,
  'a cancellation needs only the original date');
select throws_ok($$select pg_temp.book('{"request_type": "cancellation"}')$$, '23514', null, 'a cancellation without the original date is refused');
select throws_ok($$select pg_temp.book('{"original_date": "2027-02-01"}')$$, '23514', null, 'a new booking has no original date');

select results_eq($$select * from public.booking_recipients('london') order by 1$$,
  $$values ('pgtap.london@uwo.ca'::text), ('pgtap.shared@uwo.ca')$$, 'London gets the London list');
select results_eq($$select * from public.booking_recipients('both') order by 1$$,
  $$values ('pgtap.london@uwo.ca'::text), ('pgtap.shared@uwo.ca'), ('pgtap.windsor@uwo.ca')$$, 'both gets each address once');
select is_empty($$select * from public.booking_recipients('elsewhere')$$, 'an unknown campus gets nobody');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$select * from public.booking_recipients('london')$$, '42501', null, 'signed-out visitors cannot read the list');
reset role;
delete from public.notification_recipients where list = 'booking_windsor';
select pg_temp.act_as('pgtap.orig1@meds.uwo.ca');
select is_empty($$select * from public.booking_recipients('windsor')$$, 'an empty list gives nobody, not a fallback');

select * from finish();
rollback;
