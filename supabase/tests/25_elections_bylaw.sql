-- Elections by the By-law (2026-12-22): President positions get 700 words; a nomination needs
-- a nominator and a seconder; the elections role uploads election documents and keeps its
-- notice list, without the IT Director.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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
select pg_temp.mk('pgtap.pres@meds.uwo.ca', 'elections_manager');

insert into public.elections (id, title, published, nominations_open, nominations_close, platforms_due) values
  ('e0000000-0000-4000-8000-0000000000b1', 'Bylaw election', true, now() - interval '1 day', now() + interval '1 day', now() + interval '2 days');
insert into public.election_positions (id, election_id, title, kind) values
  ('a0000000-0000-4000-8000-0000000000b1', 'e0000000-0000-4000-8000-0000000000b1', 'President', 'president'),
  ('a0000000-0000-4000-8000-0000000000b2', 'e0000000-0000-4000-8000-0000000000b1', 'Sample Director', 'other');

select is(public.election_word_limit('president'), 700, 'President platforms: 700 words');
select is(public.election_word_limit('vp'), 500, 'VP platforms: 500 words');
select is(public.election_word_limit('other'), 300, 'others: 300 words');

-- Nominating needs a nominator and a seconder: two other students with Western emails.
select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000b1', 'Sample One', '', 'student2@meds.uwo.ca', 'Sample Three', 'student3@uwo.ca')$$,
  '22023', null, 'a nominator''s name is needed');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000b1', 'Sample One', 'Sample Two', 'student2@gmail.com', 'Sample Three', 'student3@uwo.ca')$$,
  '22023', null, 'with a Western email');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000b1', 'Sample One', 'Sample Two', 'student2@meds.uwo.ca', 'Sample Two', 'student2@meds.uwo.ca')$$,
  '22023', null, 'the seconder is a different student');
select throws_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000b1', 'Sample One', 'Me', 'pgtap.student1@meds.uwo.ca', 'Sample Three', 'student3@uwo.ca')$$,
  '22023', null, 'and nobody nominates themselves');
select lives_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000b1', 'Sample One', 'Sample Two', 'Student2@meds.uwo.ca', 'Sample Three', 'student3@uwo.ca')$$,
  'a complete nomination is saved');
select results_eq($$select nominator_email, seconder_email from public.election_nominations where position_id = 'a0000000-0000-4000-8000-0000000000b1'$$,
  $$values ('student2@meds.uwo.ca'::text, 'student3@uwo.ca'::text)$$, 'with its nominator and seconder');
select is(public.election_save_platform((select id from public.election_nominations where position_id = 'a0000000-0000-4000-8000-0000000000b1'), repeat('word ', 700)),
  700, 'a President candidate saves a 700-word platform');
select throws_ok($$select public.election_save_platform((select id from public.election_nominations where position_id = 'a0000000-0000-4000-8000-0000000000b1'), repeat('word ', 701))$$,
  '22023', null, 'but not 701 words');

-- A student can't upload election documents or change the notice list.
select throws_ok($$insert into storage.objects (bucket_id, name) values ('site-media', 'elections/pgtap.pdf')$$, '42501', null, 'a student cannot upload election documents');
select throws_ok($$insert into public.notification_recipients (list, email) values ('elections', 'someone@uwo.ca')$$, '42501', null, 'or add to the notice list');
reset role;

-- The President (elections role) does both, and nothing more.
select pg_temp.act_as('pgtap.pres@meds.uwo.ca');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('site-media', 'elections/pgtap.pdf')$$, 'the President uploads an election document');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('site-media', 'documents/pgtap.pdf')$$, '42501', null, 'but not other council documents');
select lives_ok($$insert into public.notification_recipients (list, email) values ('elections', 'hippo.president@uwo.ca')$$, 'adds to the elections notice list');
select throws_ok($$insert into public.notification_recipients (list, email) values ('contact', 'someone@uwo.ca')$$, '42501', null, 'but not to other lists');
reset role;

select * from finish();
rollback;
