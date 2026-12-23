-- Applying a club transition report (Noor, 2026-12-23): only community admins and the IT
-- Director can; it replaces only that club's execs and page editor; it can't be applied twice,
-- for an ending club, or when a newer report exists; Apply all does the rest. Rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
create function pg_temp.mk(e text, r public.app_role) returns void language plpgsql as $$
declare i uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, created_at) values (i, e, now());
  update public.profiles set role = r where id = i;
  insert into ids values (e, i);
end $$;
create function pg_temp.act_as(e text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from ids where name = e), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.club(slug text) returns uuid language sql as $$ select id from public.clubs where clubs.slug = $1 $$;
-- A report for a club, sent "ago" before now; returns its id.
create function pg_temp.report(c uuid, cont boolean, incoming jsonb, mname text, memail text, ago interval) returns uuid language plpgsql as $$
declare i uuid;
begin
  insert into public.club_transition_reports (club_id, academic_year, continuing, campus, current_execs, incoming_execs,
    maintainer_name, maintainer_email, members, has_advisor, events_held, first_event, second_event, allocated_budget,
    money_spent, document_path, submitter_email, applied_at)
  values (c, public.academic_year(), cont, 'london', '[{"name":"Old Exec","email":"pgtap.old@meds.uwo.ca"}]', incoming,
    mname, memail, 10, false, 2, 'Talk', 'Workshop', '$100', '$80',
    'transition/' || public.academic_year() || '/' || c || '/1.pdf', 'pgtap.old@meds.uwo.ca', now())
  returning id into i;
  update public.club_transition_reports set submitted_at = now() - ago where id = i;
  return i;
end $$;

select pg_temp.mk('pgtap.cr@meds.uwo.ca', 'community_admin');
select pg_temp.mk('pgtap.student@meds.uwo.ca', 'student');
insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-alpha', 'Pgtap Alpha', '{london}', '{specialty}'),
  ('pgtap-beta', 'Pgtap Beta', '{london}', '{specialty}'),
  ('pgtap-gamma', 'Pgtap Gamma', '{london}', '{specialty}');
insert into public.club_execs (club_id, position, name, role_title, email, is_president, show_contact)
select pg_temp.club(s), 1, 'Old Exec', '', 'pgtap.old@meds.uwo.ca', false, true from unnest(array['pgtap-alpha', 'pgtap-beta']) s;
insert into public.club_roster (club_id, email, exec_name, role_title)
select pg_temp.club(s), 'pgtap.old@meds.uwo.ca', 'Old Exec', '' from unnest(array['pgtap-alpha', 'pgtap-beta']) s;

create temp table r (name text primary key, id uuid);
grant select on r to anon, authenticated;
insert into r values
  ('alpha', pg_temp.report(pg_temp.club('pgtap-alpha'), true,
    '[{"name":"New One","email":"pgtap.new1@meds.uwo.ca"},{"name":"New Two","email":"pgtap.new2@meds.uwo.ca"}]',
    'New One', 'pgtap.new1@meds.uwo.ca', interval '0')),
  ('beta_old', pg_temp.report(pg_temp.club('pgtap-beta'), true, '[{"name":"Beta Old","email":"pgtap.bo@meds.uwo.ca"}]', 'Beta Old', 'pgtap.bo@meds.uwo.ca', interval '2 days')),
  ('beta', pg_temp.report(pg_temp.club('pgtap-beta'), true, '[{"name":"Beta New","email":"pgtap.bn@meds.uwo.ca"}]', 'Beta New', 'pgtap.bn@meds.uwo.ca', interval '1 day')),
  ('gamma', pg_temp.report(pg_temp.club('pgtap-gamma'), false, '[]', '', '', interval '0'));

select is((select count(*)::int from public.club_transition_reports where id in (select id from r) and applied_at is not null), 0,
  'a new report never arrives already applied');

select pg_temp.act_as('pgtap.student@meds.uwo.ca');
select throws_ok(format('select public.apply_transition_execs(%L)', (select id from r where name = 'alpha')), '42501', null, 'a student cannot apply a report');
reset role;

select pg_temp.act_as('pgtap.cr@meds.uwo.ca');
select is(public.apply_transition_execs((select id from r where name = 'alpha')), 'Pgtap Alpha', 'Community Relations applies a report');
reset role;
select is((select array_agg(name order by position) from public.club_execs where club_id = pg_temp.club('pgtap-alpha')),
  array['New One', 'New Two'], 'the club now lists its incoming execs');
select is((select array_agg(email) from public.club_roster where club_id = pg_temp.club('pgtap-alpha')),
  array['pgtap.new1@meds.uwo.ca'], 'the webpage manager is the only page editor');
select is((select array_agg(name) from public.club_execs where club_id = pg_temp.club('pgtap-beta')),
  array['Old Exec'], 'other clubs keep their execs');
select is((select count(*)::int from public.club_roster where club_id = pg_temp.club('pgtap-beta')), 1, 'other clubs keep their editor');

select pg_temp.act_as('pgtap.cr@meds.uwo.ca');
select throws_ok(format('select public.apply_transition_execs(%L)', (select id from r where name = 'alpha')), 'P0002', null, 'a report cannot be applied twice');
select throws_ok(format('select public.apply_transition_execs(%L)', (select id from r where name = 'gamma')), '22023', null, 'an ending club has no execs to apply');
select throws_ok(format('select public.apply_transition_execs(%L)', (select id from r where name = 'beta_old')), '22023', null, 'an older report is refused when a newer one exists');
select is(public.apply_all_transition_execs(public.academic_year()), 1, 'Apply all applies the one waiting report (Beta, newest)');
reset role;
select is((select array_agg(name) from public.club_execs where club_id = pg_temp.club('pgtap-beta')),
  array['Beta New'], 'Beta got the execs from its newest report');

select * from finish();
rollback;
