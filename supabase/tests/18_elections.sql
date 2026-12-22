-- Elections (Noor, 2026-12-21): positions, nominations, platforms, speeches.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
create function pg_temp.mk(e text, r public.app_role) returns void language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (i, e);
  update public.profiles set role = r where id = i;
  insert into ids values (e, i);
end $$;
create function pg_temp.act_as(e text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where name = e), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

select pg_temp.mk('pgtap.student1@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.student2@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.cro@meds.uwo.ca', 'elections_manager');
select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');

-- An open election, a draft, and one whose nominations closed and platforms are due.
insert into public.elections (id, title, published, nominations_open, nominations_close, platforms_due) values
  ('e0000000-0000-4000-8000-000000000001', 'Open election', true, now() - interval '1 day', now() + interval '1 day', now() + interval '2 days'),
  ('e0000000-0000-4000-8000-000000000002', 'Draft election', false, now() - interval '1 day', now() + interval '1 day', null),
  ('e0000000-0000-4000-8000-000000000003', 'Closed election', true, now() - interval '9 days', now() - interval '5 days', now() - interval '1 day');
insert into public.election_positions (id, election_id, title, term, kind) values
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'VP Sample', '2-year term', 'vp'),
  ('a0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Sample Director', '1-year term', 'other'),
  ('a0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000002', 'Draft role', '', 'other'),
  ('a0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000003', 'Closed role', '', 'other');
insert into public.election_nominations (id, election_id, position_id, user_id, email, candidate_name, platform, platform_words, speech_path)
values ('b0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004',
  (select id from ids where name = 'pgtap.student2@meds.uwo.ca'), 'pgtap.student2@meds.uwo.ca', 'Sample Candidate', 'My platform.', 2,
  'e0000000-0000-4000-8000-000000000003/b0000000-0000-4000-8000-000000000001/speech-1.mp3');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is_empty($$select 1 from public.elections where title = 'Draft election'$$, 'a draft election is not public');
select is_empty($$select 1 from public.election_positions where title = 'Draft role'$$, 'a draft election''s positions are not public');
select isnt_empty($$select 1 from public.elections where title = 'Open election'$$, 'a published election is public');
select throws_ok($$select 1 from public.election_nominations$$, '42501', null, 'signed out, nominations are not readable directly');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000002', 'Anon')$$, '42501', null, 'signed out, nobody nominates');
select is((select count(*)::int from public.election_candidates('e0000000-0000-4000-8000-000000000003')), 1, 'after the deadline, candidates are public');
select is((select platform from public.election_candidates('e0000000-0000-4000-8000-000000000003')), 'My platform.', 'with their platform');
select ok(public.election_speech_readable('e0000000-0000-4000-8000-000000000003/b0000000-0000-4000-8000-000000000001/speech-1.mp3'),
  'and their speech');
reset role;

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select lives_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000002', 'Sample Student')$$, 'a student nominates themselves');
select lives_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000001', 'Sample Student')$$, 'and may run for another position too');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000002', 'Sample Student')$$, '23505', null, 'but only once per position');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000003', 'Sample Student')$$, 'P0002', null, 'not in a draft election');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-000000000004', 'Sample Student')$$, 'P0001', null, 'not after nominations close');
select throws_ok(
  $$select public.election_save_platform((select id from public.election_nominations where position_id = 'a0000000-0000-4000-8000-000000000002'), repeat('word ', 301))$$,
  '22023', null, 'a 301-word platform is too long for a 300-word position');
select is(public.election_save_platform((select id from public.election_nominations where position_id = 'a0000000-0000-4000-8000-000000000001'), repeat('word ', 450)),
  450, 'a VP platform may run to 500 words');
select is_empty($$update public.election_nominations set status = 'removed' returning 1$$, 'a student cannot remove nominations');
select is_empty($$select 1 from public.election_nominations where candidate_name = 'Sample Candidate'$$, 'a student sees only their own nominations');
select is((select nominations from public.election_counts('e0000000-0000-4000-8000-000000000001') where position_id = 'a0000000-0000-4000-8000-000000000002'),
  1, 'the public count goes up');
select is_empty($$select 1 from public.election_candidates('e0000000-0000-4000-8000-000000000001')$$, 'names stay hidden while nominations are open');
select ok(public.election_withdraw((select id from public.election_nominations where position_id = 'a0000000-0000-4000-8000-000000000002')), 'a candidate can withdraw');
select throws_ok($$insert into public.election_positions (election_id, title) values ('e0000000-0000-4000-8000-000000000001', 'Sneaky')$$,
  '42501', null, 'a student cannot add positions');
reset role;

select pg_temp.act_as('pgtap.student2@meds.uwo.ca');
select throws_ok($$select public.election_save_platform('b0000000-0000-4000-8000-000000000001', 'Late change')$$, 'P0001', null, 'no late submissions');
reset role;

select pg_temp.act_as('pgtap.cro@meds.uwo.ca');
select is((select count(*)::int from public.election_nominations), 3, 'the elections role reads every nomination');
reset role;

select pg_temp.act_as('pgtap.admin@uwo.ca');
select is_empty($$select 1 from public.election_nominations$$, 'the IT Director does not (elections are the President''s)');
reset role;
select lives_ok($$insert into public.notification_recipients (list, email) values ('elections', 'cro@example.com')$$, 'there is an elections recipient list');

select * from finish();
rollback;
