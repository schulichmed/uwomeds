-- Repeating events and the meeting link. Own "pgtap." users, fake events only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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

select pg_temp.mk('pgtap.series.student1@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.series.editor@meds.uwo.ca', 'calendar_editor');

-- A weekly series across the March 2027 clock change: 6 p.m. Toronto each Tuesday.
select pg_temp.act_as('pgtap.series.editor@meds.uwo.ca');
insert into public.events (title, starts_at, ends_at, campuses, series_id, repeats, repeat_until, meeting_url)
select 'Fake weekly meeting', (d::date + time '18:00') at time zone 'America/Toronto', (d::date + time '19:00') at time zone 'America/Toronto',
  '{london}', '00000000-0000-4000-8000-0000000000aa', 'weekly', '2027-03-23', 'https://zoom.us/j/123'
from generate_series(date '2027-03-02', date '2027-03-23', interval '7 days') d;

select throws_ok($$insert into public.events (title, starts_at, ends_at, campuses, meeting_url) values ('x', now(), now() + interval '1 hour', '{london}', 'http://zoom.us/j/1')$$,
  '23514', null, 'a meeting link must be https');
select throws_ok($$insert into public.events (title, starts_at, ends_at, campuses, series_id) values ('x', now(), now() + interval '1 hour', '{london}', gen_random_uuid())$$,
  '23514', null, 'a series needs its repeat choice');

-- This and following: move to 7 p.m. and rename, from the third one on.
select is(public.event_series_edit(
  (select id from public.events where series_id = '00000000-0000-4000-8000-0000000000aa' and starts_at = '2027-03-16T22:00Z'),
  'Fake weekly meeting (later)', '', '2027-03-16T23:00Z', '2027-03-17T00:30Z', '', 'https://zoom.us/j/456', '{london,windsor}', '{council}'), 2,
  'this and following changes two events');
select is((select array_agg(to_char(starts_at at time zone 'America/Toronto', 'MM-DD HH24:MI') order by starts_at) from public.events
  where series_id = '00000000-0000-4000-8000-0000000000aa')::text,
  '{"03-02 18:00","03-09 18:00","03-16 19:00","03-23 19:00"}', 'earlier ones keep their time; the rest move by Toronto wall time');
select is((select count(*)::int from public.events where series_id = '00000000-0000-4000-8000-0000000000aa'
  and title = 'Fake weekly meeting (later)' and ends_at - starts_at = interval '90 minutes' and meeting_url = 'https://zoom.us/j/456'), 2,
  'the following ones get the new title, length and Meeting link');

-- Cancel this and following: the series ends earlier.
select is(public.event_series_status(
  (select id from public.events where series_id = '00000000-0000-4000-8000-0000000000aa' and starts_at = '2027-03-16T23:00Z'), 'cancelled'), 2,
  'cancel this and following');
select is((select array_agg(distinct repeat_until)::text from public.events where series_id = '00000000-0000-4000-8000-0000000000aa'),
  '{2027-03-09}', 'the series now ends at its last scheduled one');
select is(public.event_series_status(
  (select id from public.events where series_id = '00000000-0000-4000-8000-0000000000aa' and starts_at = '2027-03-16T23:00Z'), 'scheduled'), 2,
  'restore this and following');
select throws_ok($$select public.event_series_status(gen_random_uuid(), 'cancelled')$$, 'P0002', null, 'an unknown event is refused');

-- Students can't change a series.
reset role;
select pg_temp.act_as('pgtap.series.student1@meds.uwo.ca');
select throws_ok($$select public.event_series_status((select id from public.events where series_id = '00000000-0000-4000-8000-0000000000aa' limit 1), 'cancelled')$$,
  '42501', null, 'a student cannot cancel a series');
reset role;
set local role anon;
select is((select count(*)::int from public.events where series_id = '00000000-0000-4000-8000-0000000000aa' and status = 'scheduled'), 4,
  'signed out, all four are visible');

select * from finish();
rollback;
