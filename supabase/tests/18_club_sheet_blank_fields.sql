-- apply_club_sheet with a club whose Club Type or Campus is blank in the sheet (Noor,
-- 2026-12-22). The page sends null for a blank one; Apply used to fail for the whole sheet
-- ("cannot extract elements from a scalar"). Fake data in the parser's output shape.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.act_as(e text) returns void language plpgsql as $$
declare u uuid := (select id from public.profiles where email = public.normalise_email(e));
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

insert into auth.users (id, email) values (gen_random_uuid(), 'pgtap.blank.admin@meds.uwo.ca');
update public.profiles set role = 'community_admin' where email = 'pgtap.blank.admin@meds.uwo.ca';
insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-type-only', 'Pgtap Type Only', '{windsor}', '{specialty}'),
  ('pgtap-campus-only', 'Pgtap Campus Only', '{london}', '{cultural}'),
  ('pgtap-neither', 'Pgtap Neither', '{london,windsor}', '{teaching}');

create temp table sheet as
select jsonb_build_array(
  jsonb_build_object('club_id', (select id from public.clubs where slug = 'pgtap-type-only'),
    'campuses', null, 'categories', '["hobbies"]'::jsonb,
    'execs', '[{"name":"Sample A","email":"pgtap.blank.a@uwo.ca"},{"name":"Sample B","email":"pgtap.blank.b@meds.uwo.ca"}]'::jsonb,
    'editors', '[{"name":"Sample A","email":"pgtap.blank.a@uwo.ca"}]'::jsonb),
  jsonb_build_object('club_id', (select id from public.clubs where slug = 'pgtap-campus-only'),
    'campuses', '["london","windsor"]'::jsonb, 'categories', null,
    'execs', '[{"name":"Sample C","email":"pgtap.blank.c@uwo.ca"}]'::jsonb,
    'editors', '[{"name":"Sample C","email":"pgtap.blank.c@uwo.ca"}]'::jsonb),
  jsonb_build_object('club_id', (select id from public.clubs where slug = 'pgtap-neither'),
    'campuses', null, 'categories', null,
    'execs', '[{"name":"Sample D","email":"pgtap.blank.d@uwo.ca"}]'::jsonb,
    'editors', '[]'::jsonb)) as s;
grant select on sheet to authenticated;

select pg_temp.act_as('pgtap.blank.admin@meds.uwo.ca');
select lives_ok($$select public.apply_club_sheet((select s from sheet))$$, 'a sheet with a blank type or campus applies');
select lives_ok($$select public.apply_club_sheet((select s from sheet))$$, 'and applies again over the same execs');
reset role;

select is((select campuses::text from public.clubs where slug = 'pgtap-type-only'), '{windsor}', 'a blank campus keeps the club''s campus');
select is((select categories::text from public.clubs where slug = 'pgtap-type-only'), '{hobbies}', 'the type is still updated');
select is((select categories::text from public.clubs where slug = 'pgtap-campus-only'), '{cultural}', 'a blank type keeps the club''s type');
select is((select campuses::text from public.clubs where slug = 'pgtap-campus-only'), '{london,windsor}', 'the campus is still updated');
select results_eq($$select e.email from public.club_execs e join public.clubs c on c.id = e.club_id
  where c.slug like 'pgtap-%' order by c.slug, e.position$$,
  $$values ('pgtap.blank.c@uwo.ca'::text), ('pgtap.blank.d@uwo.ca'), ('pgtap.blank.a@uwo.ca'), ('pgtap.blank.b@meds.uwo.ca')$$,
  'every club''s execs are listed');
select results_eq($$select email from public.club_roster order by email$$,
  $$values ('pgtap.blank.a@uwo.ca'::text), ('pgtap.blank.c@uwo.ca')$$, 'the primary contacts are the editors');

select * from finish();
rollback;
