-- Board initiatives (the OSM-style board's sections): the club's board members only.
-- Uses its own "pgtap." users and clubs; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.act_as(e text) returns void language plpgsql as $$
declare u uuid := (select id from public.profiles where email = public.normalise_email(e));
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.club(s text) returns uuid language sql as $$ select id from public.clubs where slug = s $$;

insert into auth.users (id, email) values (gen_random_uuid(), 'pgtap.init.exec@meds.uwo.ca'), (gen_random_uuid(), 'pgtap.init.student@meds.uwo.ca');
insert into public.clubs (slug, name) values ('pgtap-init-a', 'Pgtap Init A'), ('pgtap-init-b', 'Pgtap Init B');
insert into public.club_execs (club_id, name, email) values (pg_temp.club('pgtap-init-a'), 'Sample Exec', 'pgtap.init.exec@meds.uwo.ca');
insert into public.club_board_initiatives (club_id, name) values (pg_temp.club('pgtap-init-b'), 'Other club plan');

select pg_temp.act_as('pgtap.init.exec@meds.uwo.ca');
select lives_ok(format($$insert into public.club_board_initiatives (club_id, name, when_line) values ('%s', 'Suture Night', 'Jan 14')$$, pg_temp.club('pgtap-init-a')),
  'an exec adds an initiative');
select throws_ok(format($$insert into public.club_board_initiatives (club_id, name) values ('%s', 'suture night')$$, pg_temp.club('pgtap-init-a')),
  '23505', null, 'names are unique per club, ignoring case');
select lives_ok($$update public.club_board_initiatives set ideas = 'Demo first' where name = 'Suture Night'$$, 'and edits its notes');
select throws_ok($$update public.club_board_initiatives set name = 'Renamed' where name = 'Suture Night'$$, '23514', null, 'but not its name');
select lives_ok(format($$insert into public.club_tasks (club_id, academic_year, title, initiative) values ('%s', '2026-27', 'Book the lab', 'Suture Night')$$, pg_temp.club('pgtap-init-a')),
  'a task goes in an initiative');
select results_eq($$select count(*)::int from public.club_board_initiatives where club_id in (select id from public.clubs where slug like 'pgtap-init-%')$$,
  $$values (1)$$, 'an exec sees no other club''s initiatives');
reset role;

select pg_temp.act_as('pgtap.init.student@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_board_initiatives where club_id in (select id from public.clubs where slug like 'pgtap-init-%')$$,
  $$values (0)$$, 'a student sees none');
select throws_ok(format($$insert into public.club_board_initiatives (club_id, name) values ('%s', 'Nope')$$, pg_temp.club('pgtap-init-a')),
  '42501', null, 'nor adds one');
reset role;

select * from finish();
rollback;
