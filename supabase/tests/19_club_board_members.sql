-- Club board access (Noor, 2026-12-21): every exec in the club sheet uses their club's
-- board, execs add helpers by Western email, and nobody else sees anything. Page editing
-- stays with roster editors. Uses its own "pgtap." users and clubs; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

create function pg_temp.mk(e text) returns uuid language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (i, e);
  return i;
end $$;

create function pg_temp.act_as(e text) returns void language plpgsql as $$
declare u uuid := (select id from public.profiles where email = public.normalise_email(e));
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function pg_temp.club(s text) returns uuid language sql as $$ select id from public.clubs where slug = s $$;

select pg_temp.mk('pgtap.mem.primary@meds.uwo.ca');
select pg_temp.mk('pgtap.mem.exec@uwo.ca');
select pg_temp.mk('pgtap.mem.otherexec@meds.uwo.ca');
select pg_temp.mk('pgtap.mem.helper@meds.uwo.ca');
select pg_temp.mk('pgtap.mem.student@meds.uwo.ca');
select pg_temp.mk('pgtap.mem.admin@meds.uwo.ca');
update public.profiles set role = 'community_admin' where email = 'pgtap.mem.admin@meds.uwo.ca';

insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-mem-a', 'Pgtap Mem A', '{london}', '{specialty}'),
  ('pgtap-mem-b', 'Pgtap Mem B', '{windsor}', '{hobbies}');
-- Club A: a primary contact on the roster, and a second exec only in the sheet's exec list.
-- Club B: one exec, only in its exec list.
insert into public.club_roster (club_id, email, exec_name) values
  (pg_temp.club('pgtap-mem-a'), 'pgtap.mem.primary@meds.uwo.ca', 'Sample Primary');
insert into public.club_execs (club_id, position, name, role_title, email) values
  (pg_temp.club('pgtap-mem-a'), 1, 'Sample Primary', 'President', 'pgtap.mem.primary@meds.uwo.ca'),
  (pg_temp.club('pgtap-mem-a'), 2, 'Sample Exec', 'VP Events', 'pgtap.mem.exec@uwo.ca'),
  (pg_temp.club('pgtap-mem-a'), 3, 'Sample No Email', 'Year rep', null),
  (pg_temp.club('pgtap-mem-b'), 1, 'Sample Other', 'President', 'pgtap.mem.otherexec@meds.uwo.ca');
insert into public.club_tasks (club_id, academic_year, step, title) values
  (pg_temp.club('pgtap-mem-a'), '2026-27', 'budget', 'Club budget'),
  (pg_temp.club('pgtap-mem-b'), '2026-27', 'budget', 'Club budget');

-- An exec from the sheet who is not the primary contact
select pg_temp.act_as('pgtap.mem.exec@uwo.ca');
select ok(public.is_club_member(pg_temp.club('pgtap-mem-a')), 'an exec in the sheet is a member of their club''s board');
select ok(not public.is_club_editor(pg_temp.club('pgtap-mem-a')), 'but not a page editor');
select results_eq($$select count(*)::int from public.club_tasks where club_id in (select id from public.clubs where slug like 'pgtap-mem-%')$$,
  $$values (1)$$, 'an exec sees their own club''s tasks and no other club''s');
select lives_ok(format($$insert into public.club_tasks (club_id, academic_year, title) values ('%s', '2026-27', 'Book the room')$$,
  pg_temp.club('pgtap-mem-a')), 'an exec adds a task');
select lives_ok($$update public.club_tasks set status = 'doing' where title = 'Book the room'$$, 'and moves it');
select lives_ok(format($$insert into public.club_board_links (club_id, label, url) values ('%s', 'Drive', 'https://drive.google.com/x')$$,
  pg_temp.club('pgtap-mem-a')), 'and adds a board link');
select results_eq($$select slug, can_edit from public.my_clubs() where slug like 'pgtap-mem-%'$$,
  $$values ('pgtap-mem-a'::text, false)$$, 'My clubs lists the club, not editable');
select lives_ok(format($$insert into public.club_board_members (club_id, email) values ('%s', ' PGTAP.Mem.Helper@meds.uwo.ca ')$$,
  pg_temp.club('pgtap-mem-a')), 'an exec adds a helper (email normalised)');
select throws_ok(format($$insert into public.club_board_members (club_id, email) values ('%s', 'someone@gmail.com')$$,
  pg_temp.club('pgtap-mem-a')), '23514', null, 'a helper must have a Western email');
select throws_ok(format($$insert into public.club_board_members (club_id, email) values ('%s', 'pgtap.mem.x@meds.uwo.ca')$$,
  pg_temp.club('pgtap-mem-b')), '42501', null, 'an exec can''t add a helper to another club');
select results_eq($$select kind, name, edits_page from public.club_board_people((select id from public.clubs where slug = 'pgtap-mem-a')) order by kind, name$$,
  $$values ('exec'::text, 'Sample Exec'::text, false), ('exec', 'Sample Primary', true), ('helper', '', false)$$,
  'the board lists execs with an email and helpers, marking who edits the page');
select results_eq($$select count(*)::int from public.club_board_people((select id from public.clubs where slug = 'pgtap-mem-b'))$$,
  $$values (0)$$, 'and lists nobody for another club');
reset role;

-- The primary contact still edits the page
select pg_temp.act_as('pgtap.mem.primary@meds.uwo.ca');
select results_eq($$select slug, can_edit from public.my_clubs() where slug like 'pgtap-mem-%'$$,
  $$values ('pgtap-mem-a'::text, true)$$, 'My clubs marks the primary contact''s club as editable');
select lives_ok(format($$select public.save_club('%s', '{"description": "Saved by the primary contact", "execs": [
  {"name": "Sample Primary", "role_title": "President", "email": "pgtap.mem.primary@meds.uwo.ca"},
  {"name": "Sample Exec", "role_title": "VP Events", "email": "pgtap.mem.exec@uwo.ca"}]}')$$, pg_temp.club('pgtap-mem-a')),
  'the primary contact saves the club page');
reset role;

-- A helper
select pg_temp.act_as('pgtap.mem.helper@meds.uwo.ca');
select ok(public.is_club_member(pg_temp.club('pgtap-mem-a')), 'a helper is a member of the board');
select results_eq($$select count(*)::int from public.club_tasks where club_id in (select id from public.clubs where slug like 'pgtap-mem-%')$$,
  $$values (2)$$, 'a helper reads the club''s tasks');
select lives_ok(format($$insert into public.club_tasks (club_id, academic_year, title) values ('%s', '2026-27', 'Helper task')$$,
  pg_temp.club('pgtap-mem-a')), 'and adds one');
select throws_ok(format($$select public.save_club('%s', '{"description": "Helper edit"}')$$, pg_temp.club('pgtap-mem-a')),
  '42501', null, 'a helper can''t save the club page');
select throws_ok(format($$insert into public.club_board_members (club_id, email) values ('%s', 'pgtap.mem.y@meds.uwo.ca')$$,
  pg_temp.club('pgtap-mem-a')), '42501', null, 'nor add helpers');
select results_eq($$select slug, can_edit from public.my_clubs() where slug like 'pgtap-mem-%'$$,
  $$values ('pgtap-mem-a'::text, false)$$, 'My clubs lists the club for the helper');
reset role;
select is((select description from public.clubs where slug = 'pgtap-mem-a'), 'Saved by the primary contact', 'the helper''s save changed nothing');

-- An exec of another club, and a plain student
select pg_temp.act_as('pgtap.mem.otherexec@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_tasks where club_id = (select id from public.clubs where slug = 'pgtap-mem-a')$$,
  $$values (0)$$, 'an exec of another club sees none of the club''s tasks');
select results_eq($$select count(*)::int from public.club_board_members$$, $$values (0)$$, 'nor its helpers');
reset role;
select pg_temp.act_as('pgtap.mem.student@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_tasks where club_id in (select id from public.clubs where slug like 'pgtap-mem-%')$$,
  $$values (0)$$, 'a student sees no club tasks');
select results_eq($$select count(*)::int from public.my_clubs()$$, $$values (0)$$, 'and has no clubs');
reset role;

-- Applying the club sheet again keeps the helpers
select pg_temp.act_as('pgtap.mem.admin@meds.uwo.ca');
select lives_ok(format($$select public.apply_club_sheet(jsonb_build_array(jsonb_build_object('club_id', '%s',
  'execs', '[{"name":"Sample Primary","email":"pgtap.mem.primary@meds.uwo.ca"},{"name":"Sample Exec","email":"pgtap.mem.exec@uwo.ca"}]'::jsonb,
  'editors', '[{"name":"Sample Primary","email":"pgtap.mem.primary@meds.uwo.ca"}]'::jsonb)))$$, pg_temp.club('pgtap-mem-a')),
  'the community admin applies the sheet again');
reset role;
select results_eq($$select count(*)::int from public.club_board_members where club_id = (select id from public.clubs where slug = 'pgtap-mem-a')$$,
  $$values (1)$$, 'the helper is still there');

-- Removing a helper ends their access
select pg_temp.act_as('pgtap.mem.exec@uwo.ca');
delete from public.club_board_members where email = 'pgtap.mem.helper@meds.uwo.ca';
reset role;
select pg_temp.act_as('pgtap.mem.helper@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_tasks where club_id in (select id from public.clubs where slug like 'pgtap-mem-%')$$,
  $$values (0)$$, 'a removed helper sees no tasks');
select throws_ok(format($$insert into public.club_tasks (club_id, academic_year, title) values ('%s', '2026-27', 'Too late')$$,
  pg_temp.club('pgtap-mem-a')), '42501', null, 'and can''t add any');
reset role;

-- Signed out
set local role anon;
select throws_ok($$select count(*) from public.club_board_members$$, '42501', null, 'signed-out visitors can''t read helpers');
reset role;

select * from finish();
rollback;
