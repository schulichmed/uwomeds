-- How long the site keeps records: only the IT Director clears them, only what's past its keep
-- period goes, and clubs, execs and admins stay. Uses its own "pgtap." rows; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
create function pg_temp.mk(e text, r public.app_role, seen timestamptz default now()) returns void language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, created_at, last_sign_in_at) values (i, e, seen, seen);
  update public.profiles set role = r where id = i;
  insert into ids values (e, i);
end $$;
create function pg_temp.act_as(e text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where name = e), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.booking(ends timestamptz, original uuid default null) returns uuid language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into public.bookings (id, user_id, requester_name, requester_email, request_type, original_booking_id, original_date, event_title,
    starts_at, ends_at, event_type, campus, status)
  values (i, (select id from ids where name = 'pgtap.keepbooker@meds.uwo.ca'), 'Sample Booker', 'pgtap.keepbooker@meds.uwo.ca',
    case when original is null then 'new' else 'reschedule' end, original,
    case when original is null then null else (ends - interval '7 days')::date end,
    'Fake event', ends - interval '1 hour', ends, 'in_person', 'london', 'confirmed');
  return i;
end $$;

select pg_temp.mk('pgtap.keepit@uwo.ca', 'site_admin');
select pg_temp.mk('pgtap.keepstudent@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.keepbooker@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.graduate@meds.uwo.ca', 'student', now() - interval '4 years');
select pg_temp.mk('pgtap.oldexec@meds.uwo.ca', 'student', now() - interval '4 years');
select pg_temp.mk('pgtap.oldadmin@meds.uwo.ca', 'booking_admin', now() - interval '4 years');

insert into public.clubs (slug, name, campuses, categories) values ('pgtap-keep', 'Pgtap Keep', '{london}', '{specialty}');
insert into public.club_roster (club_id, email, exec_name) select id, 'pgtap.oldexec@meds.uwo.ca', 'Sample Exec' from public.clubs where slug = 'pgtap-keep';
insert into public.club_budgets (club_id, academic_year, club_name) select id, y, 'Pgtap Keep' from public.clubs, (values ('2020-21'), (public.academic_year())) v(y) where slug = 'pgtap-keep';
insert into public.club_tasks (club_id, academic_year, step, title) select id, y, 'budget', 'Club budget' from public.clubs, (values ('2020-21'), (public.academic_year())) v(y) where slug = 'pgtap-keep';
insert into public.club_proposals (name, campus, execs, mandate, planned_events, edid, collects_fees, short_description, mission, managers)
values ('Pgtap Old Proposal', 'london', '[{"name":"A","email":"a@meds.uwo.ca"},{"name":"B","email":"b@meds.uwo.ca"}]', 'M', 'P', 'E', false, 'S', 'M', '[{"name":"A","email":"a@meds.uwo.ca"}]');
update public.club_proposals set submitted_at = now() - interval '5 years' where name = 'Pgtap Old Proposal';

-- An old booking with an old reschedule of it (both go), and an old one a recent reschedule points at (kept).
select pg_temp.booking(now() - interval '2 years', pg_temp.booking(now() - interval '2 years'));
select pg_temp.booking(now() - interval '1 day', pg_temp.booking(now() - interval '2 years'));

insert into public.elections (id, title, voting_close, nominations_open, nominations_close) values
  ('e1000000-0000-4000-8000-000000000001', 'Old election', now() - interval '2 years', now() - interval '3 years', now() - interval '2 years 1 month'),
  ('e1000000-0000-4000-8000-000000000002', 'Recent election', now() - interval '10 days', now() - interval '40 days', now() - interval '20 days');
insert into public.election_positions (id, election_id, title) values
  ('a1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'Old role'),
  ('a1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000002', 'Recent role');
insert into public.election_nominations (id, election_id, position_id, user_id, email, candidate_name, speech_path) values
  ('b1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
    (select id from ids where name = 'pgtap.keepstudent@meds.uwo.ca'), 'pgtap.keepstudent@meds.uwo.ca', 'Sample Old',
    'e1000000-0000-4000-8000-000000000001/b1000000-0000-4000-8000-000000000001/speech-1.mp3'),
  ('b1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002',
    (select id from ids where name = 'pgtap.keepstudent@meds.uwo.ca'), 'pgtap.keepstudent@meds.uwo.ca', 'Sample Recent',
    'e1000000-0000-4000-8000-000000000002/b1000000-0000-4000-8000-000000000002/speech-1.mp3');

select is(public.election_speech_expired('e1000000-0000-4000-8000-000000000001/b1000000-0000-4000-8000-000000000001/speech-1.mp3'), true,
  'a speech from an election over for more than 30 days may be cleared');
select is(public.election_speech_expired('e1000000-0000-4000-8000-000000000002/b1000000-0000-4000-8000-000000000002/speech-1.mp3'), false,
  'a speech from a recent election may not');

-- A student
select pg_temp.act_as('pgtap.keepstudent@meds.uwo.ca');
select throws_ok($$select * from public.retention_due()$$, '42501', null, 'a student can''t see what is due to be cleared');
select throws_ok($$select * from public.retention_clear()$$, '42501', null, 'nor clear anything');
select throws_ok($$select * from public.retention_files()$$, '42501', null, 'nor list the files');
reset role;

-- The IT Director
select pg_temp.act_as('pgtap.keepit@uwo.ca');
select results_eq($$select kind, rows from public.retention_due() order by kind$$,
  $$values ('accounts'::text, 1), ('bookings', 2), ('budgets', 1), ('nominations', 1), ('proposals', 1), ('speeches', 1), ('tasks', 1), ('transition', 0)$$,
  'the IT Director sees what is past its keep period');
select results_eq($$select bucket, path from public.retention_files()$$,
  $$values ('election-speeches'::text, 'e1000000-0000-4000-8000-000000000001/b1000000-0000-4000-8000-000000000001/speech-1.mp3'::text)$$,
  'and which files to remove first');
select results_eq($$select kind, rows from public.retention_clear() order by kind$$,
  $$values ('accounts'::text, 1), ('bookings', 2), ('budgets', 1), ('nominations', 1), ('proposals', 1), ('speeches', 1), ('tasks', 1), ('transition', 0)$$,
  'clearing removes exactly that');
reset role;

select results_eq($$select academic_year from public.club_budgets where club_name = 'Pgtap Keep'$$, $$values (public.academic_year())$$,
  'this year''s budget stays');
select results_eq($$select academic_year from public.club_tasks where club_id = (select id from public.clubs where slug = 'pgtap-keep')$$,
  $$values (public.academic_year())$$, 'so do this year''s tasks');
select results_eq($$select count(*)::int from public.bookings where requester_email = 'pgtap.keepbooker@meds.uwo.ca'$$, $$values (2)$$,
  'a recent booking stays, with the old booking it reschedules');
select results_eq($$select candidate_name, speech_path is not null from public.election_nominations where email = 'pgtap.keepstudent@meds.uwo.ca'$$,
  $$values ('Sample Recent'::text, true)$$, 'the recent nomination and its speech stay');
select results_eq($$select count(*)::int from public.elections where id::text like 'e1000000-%'$$, $$values (2)$$,
  'the elections themselves stay');
select results_eq($$select count(*)::int from public.profiles where email = 'pgtap.graduate@meds.uwo.ca'$$, $$values (0)$$,
  'an account unused for 3 years goes');
select results_eq($$select count(*)::int from public.profiles where email in ('pgtap.oldexec@meds.uwo.ca', 'pgtap.oldadmin@meds.uwo.ca')$$, $$values (2)$$,
  'but not a rostered exec or an admin');
select results_eq($$select count(*)::int from public.clubs where slug = 'pgtap-keep'$$, $$values (1)$$, 'and the club stays');

select * from finish();
rollback;
