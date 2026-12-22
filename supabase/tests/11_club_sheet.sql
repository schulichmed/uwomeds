-- apply_club_sheet: the council's own exec sheet. Primary contacts become the only editors,
-- every exec is listed, type and campus update. Uses its own "pgtap." users and clubs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create function pg_temp.mk(e text, r public.app_role) returns void language plpgsql as $$
begin
  insert into auth.users (id, email) values (gen_random_uuid(), e);
  update public.profiles set role = r where email = e;
end $$;

create function pg_temp.act_as(e text) returns void language plpgsql as $$
declare u uuid := (select id from public.profiles where email = public.normalise_email(e));
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

select pg_temp.mk('pgtap.community@meds.uwo.ca', 'community_admin');
select pg_temp.mk('pgtap.student1@meds.uwo.ca', 'student');
insert into public.clubs (slug, name, campuses, categories) values ('pgtap-sheet', 'Pgtap Sheet Club', '{london}', '{specialty}');
insert into public.club_execs (club_id, name, email, show_contact)
select id, 'Old Exec', 'pgtap.b@uwo.ca', false from public.clubs where slug = 'pgtap-sheet';

create temp table sheet as
select jsonb_build_array(jsonb_build_object(
  'club_id', (select id from public.clubs where slug = 'pgtap-sheet'),
  'campuses', '["london","windsor"]'::jsonb, 'categories', '["hobbies"]'::jsonb,
  'execs', '[{"name":"Sample B","email":"pgtap.b@uwo.ca"},{"name":"Sample A","email":"pgtap.a@uwo.ca"}]'::jsonb,
  'editors', '[{"name":"Sample B","email":"pgtap.b@uwo.ca"}]'::jsonb)) as s;
grant select on sheet to authenticated;

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select throws_ok($$select public.apply_club_sheet((select s from sheet))$$, '42501', null, 'a student cannot apply the sheet');

reset role;
select pg_temp.act_as('pgtap.community@meds.uwo.ca');
select lives_ok($$select public.apply_club_sheet((select s from sheet))$$, 'the community admin applies the sheet');
reset role;

select results_eq($$select email from public.club_roster$$, $$values ('pgtap.b@uwo.ca'::text)$$,
  'only the primary contact can edit, and the old roster is gone');
select results_eq($$select e.name, e.email, e.position from public.club_execs e join public.clubs c on c.id = e.club_id
  where c.slug = 'pgtap-sheet' order by e.position$$,
  $$values ('Sample B'::text, 'pgtap.b@uwo.ca'::text, 1), ('Sample A'::text, 'pgtap.a@uwo.ca'::text, 2)$$, 'every exec is listed, primary contact first');
select is((select e.show_contact from public.club_execs e where e.email = 'pgtap.b@uwo.ca'), false, 'an exec who hid their email stays hidden');
select is((select e.show_contact from public.club_execs e where e.email = 'pgtap.a@uwo.ca'), true, 'a new exec from the sheet is listed with their email');
select is((select campuses::text from public.clubs where slug = 'pgtap-sheet'), '{london,windsor}', 'the campus is updated');
select is((select categories::text from public.clubs where slug = 'pgtap-sheet'), '{hobbies}', 'the type is updated');
select is((select count(*)::int from public.club_execs e join public.clubs c on c.id = e.club_id where c.slug = 'fake-surgery-club'), 2,
  'clubs not in the sheet keep their listed execs');

select * from finish();
rollback;
