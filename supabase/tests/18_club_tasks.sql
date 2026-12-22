-- Club dashboard and task board: club_tasks and club_board_links are only for the club's
-- rostered execs and club admins. Uses its own "pgtap." users and clubs; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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

select pg_temp.mk('pgtap.boardexec@meds.uwo.ca');
select pg_temp.mk('pgtap.boardstudent@meds.uwo.ca');
select pg_temp.mk('pgtap.boardcommunity@meds.uwo.ca');
update public.profiles set role = 'community_admin' where email = 'pgtap.boardcommunity@meds.uwo.ca';

insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-board-a', 'Pgtap Board A', '{london}', '{specialty}'),
  ('pgtap-board-b', 'Pgtap Board B', '{windsor}', '{hobbies}');
insert into public.club_roster (club_id, email, exec_name) values
  (pg_temp.club('pgtap-board-a'), 'pgtap.boardexec@meds.uwo.ca', 'Sample Exec');
insert into public.club_tasks (club_id, academic_year, step, title) values
  (pg_temp.club('pgtap-board-b'), '2026-27', 'budget', 'Club budget');

-- A rostered exec
select pg_temp.act_as('pgtap.boardexec@meds.uwo.ca');
select lives_ok(format($$insert into public.club_tasks (club_id, academic_year, step, title, owner) values
  ('%1$s', '2026-27', 'budget', 'Club budget', 'VP Finance'), ('%1$s', '2026-27', null, 'Book the room', '')$$, pg_temp.club('pgtap-board-a')),
  'an exec adds tasks to their club''s board');
select lives_ok(format($$insert into public.club_tasks (club_id, academic_year, step, title) values ('%s', '2026-27', 'budget', 'Again')
  on conflict (club_id, academic_year, step) do nothing$$, pg_temp.club('pgtap-board-a')), 'adding a step twice is ignored');
select results_eq(format($$select count(*)::int from public.club_tasks where club_id = '%s'$$, pg_temp.club('pgtap-board-a')),
  $$values (2)$$, 'so each step is there once');
select results_eq($$select count(*)::int from public.club_tasks where club_id <> (select id from public.clubs where slug = 'pgtap-board-a')$$,
  $$values (0)$$, 'an exec sees no other club''s tasks');
select throws_ok(format($$insert into public.club_tasks (club_id, academic_year, title) values ('%s', '2026-27', 'No')$$, pg_temp.club('pgtap-board-b')),
  '42501', null, 'nor adds to another club''s board');
update public.club_tasks set status = 'done', link_url = 'https://drive.google.com/drive/folders/x' where step = 'budget';
select results_eq($$select status, updated_by is not null from public.club_tasks where step = 'budget'$$,
  $$values ('done'::text, true)$$, 'an exec ticks off a step, and the change is stamped');
select throws_ok($$update public.club_tasks set link_url = 'javascript:alert(1)' where step = 'budget'$$,
  '23514', null, 'a task link must be a web link');
select throws_ok($$update public.club_tasks set step = 'page' where step = 'budget'$$,
  '23514', null, 'a step can''t become another step');
delete from public.club_tasks where step = 'budget';
select results_eq($$select count(*)::int from public.club_tasks where step = 'budget'$$, $$values (1)$$, 'a timeline step can''t be deleted');
delete from public.club_tasks where step is null;
select results_eq($$select count(*)::int from public.club_tasks where step is null$$, $$values (0)$$, 'an added task can be deleted');
select lives_ok(format($$insert into public.club_board_links (club_id, label, url) values ('%s', 'Google Drive', 'https://drive.google.com/x')$$,
  pg_temp.club('pgtap-board-a')), 'an exec adds a board link');
select throws_ok(format($$insert into public.club_board_links (club_id, label, url) values ('%s', 'Bad', 'ftp://example.com')$$,
  pg_temp.club('pgtap-board-a')), '23514', null, 'a board link must be a web link');
reset role;

-- A student on no roster
select pg_temp.act_as('pgtap.boardstudent@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_tasks where academic_year = '2026-27'
  and club_id in (select id from public.clubs where slug like 'pgtap-board-%')$$, $$values (0)$$, 'a student sees no club tasks');
select results_eq($$select count(*)::int from public.club_board_links$$, $$values (0)$$, 'nor board links');
reset role;

-- A community admin (Community Relations Director)
select pg_temp.act_as('pgtap.boardcommunity@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_tasks where club_id in (select id from public.clubs where slug like 'pgtap-board-%')$$,
  $$values (2)$$, 'a community admin sees every club''s tasks');
select lives_ok($$update public.club_tasks set status = 'doing' where club_id = (select id from public.clubs where slug = 'pgtap-board-b')$$,
  'and can change them');
reset role;

-- Signed out
set local role anon;
select throws_ok($$select count(*) from public.club_tasks$$, '42501', null, 'signed-out visitors can''t read the board');
reset role;

select * from finish();
rollback;
