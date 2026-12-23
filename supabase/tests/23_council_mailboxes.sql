-- Council role mailboxes (Noor, 2026-12-22): signing in with a position's mailbox gives its roles,
-- added to any role set by hand; the President runs elections, the IT Director does not.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
create function pg_temp.mk(e text) returns void language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (i, e);
  insert into ids values (e, i);
end $$;
create function pg_temp.act_as(e text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where name = e), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

-- The list.
select is((select count(*)::int from public.council_mailboxes), 16, 'sixteen council mailboxes');
select is((select roles from public.council_mailboxes where email = 'hippo.president@uwo.ca'), '{page_editor,elections_manager}'::public.app_role[], 'President: page editor and elections');
select is((select roles from public.council_mailboxes where email = 'hippo.it@uwo.ca'), '{site_admin}'::public.app_role[], 'IT Director: site admin');
select is((select array_agg(email) from public.council_mailboxes where 'elections_manager' = any (roles)), '{hippo.president@uwo.ca}'::text[], 'only the President mailbox runs elections');
select throws_ok($$insert into public.council_mailboxes (email, position, sort, slug) values ('someone@gmail.com', 'Outside', 99, 'outside')$$, '23514', null, 'only @uwo.ca addresses');

-- Accounts: the mailboxes sign in as ordinary students; their roles come from the list.
select pg_temp.mk('hippo.president@uwo.ca');
select pg_temp.mk('hippo.it@uwo.ca');
select pg_temp.mk('hippo.ghl@uwo.ca');
select pg_temp.mk('hippo.events@uwo.ca');
select pg_temp.mk('pgtap.student@meds.uwo.ca');
select is((select role from public.profiles where email = 'hippo.president@uwo.ca'), 'student'::public.app_role, 'nothing is set on the profile');

-- Signed out, anyone may read the list but nobody changes it.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.council_mailboxes), 16, 'signed out, the list is readable (the council page shows it)');
select is(public.current_app_roles(), null::public.app_role[], 'signed out, no roles');
select throws_ok($$delete from public.council_mailboxes$$, '42501', null, 'signed out, the list cannot be changed');
reset role;

select pg_temp.act_as('hippo.president@uwo.ca');
select is(public.current_app_roles(), '{student,page_editor,elections_manager}'::public.app_role[], 'the President mailbox holds its own role, then the mailbox''s');
select ok(public.has_role('elections_manager'), 'the President has the elections role');
select ok(public.has_role('page_editor'), 'and page editor');
select ok(not public.has_role('site_admin'), 'but not site admin');
select ok(public.can_run_elections(), 'the President can run elections');
select lives_ok($$insert into public.elections (id, title, published) values ('e0000000-0000-4000-8000-0000000000a1', 'Pres election', false)$$, 'creates an election');
select lives_ok($$insert into public.election_positions (id, election_id, title, kind) values ('a0000000-0000-4000-8000-0000000000a1', 'e0000000-0000-4000-8000-0000000000a1', 'VP Sample', 'vp')$$, 'adds a position');
select isnt_empty($$update public.elections set nominations_open = now() - interval '1 hour', nominations_close = now() + interval '1 day', platforms_due = now() + interval '2 days'
  where id = 'e0000000-0000-4000-8000-0000000000a1' returning 1$$, 'opens nominations and sets the dates');
select isnt_empty($$update public.elections set published = true where id = 'e0000000-0000-4000-8000-0000000000a1' returning 1$$, 'publishes it');
select throws_ok($$delete from public.council_mailboxes$$, '42501', null, 'a mailbox cannot change the list');
reset role;

-- A student nominates, so there is something for the President to read.
select pg_temp.act_as('pgtap.student@meds.uwo.ca');
select lives_ok($$select public.election_nominate('a0000000-0000-4000-8000-0000000000a1', 'Sample Student')$$, 'a student nominates themselves');
select is_empty($$update public.elections set published = false returning 1$$, 'a student cannot change an election');
select ok(not public.can_run_elections(), 'a student does not run elections');
reset role;

select pg_temp.act_as('hippo.president@uwo.ca');
select is((select count(*)::int from public.election_nominations where election_id = 'e0000000-0000-4000-8000-0000000000a1'), 1, 'the President reads nominations and platforms');
select isnt_empty($$update public.elections set nominations_close = now() - interval '1 minute' where id = 'e0000000-0000-4000-8000-0000000000a1' returning 1$$, 'and closes nominations');
reset role;

select pg_temp.act_as('hippo.it@uwo.ca');
select ok(public.has_role('site_admin'), 'the IT Director mailbox is full admin');
select ok(not public.can_run_elections(), 'but does not run elections');
select is_empty($$select 1 from public.election_nominations$$, 'and cannot read nominations');
select is_empty($$update public.elections set published = false returning 1$$, 'or change an election');
reset role;

-- A mailbox with no roles is just a student; a hand-set role adds to a mailbox's.
select pg_temp.act_as('hippo.ghl@uwo.ca');
select is(public.current_app_roles(), '{student}'::public.app_role[], 'a mailbox with no roles is a student');
reset role;
update public.profiles set role = 'booking_admin' where email = 'hippo.events@uwo.ca';
select pg_temp.act_as('hippo.events@uwo.ca');
select ok(public.has_role('booking_admin') and public.has_role('calendar_editor'), 'a hand-set role works alongside the mailbox''s');
reset role;

select * from finish();
rollback;
