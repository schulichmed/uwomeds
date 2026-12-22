-- Plan Tasks 6 and 7: save_club, my_clubs, apply_roster and clear_roster.
-- Uses its own "pgtap." users and clubs; the roster changes roll back with the test.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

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

select pg_temp.mk('pgtap.exec1@meds.uwo.ca');
select pg_temp.mk('pgtap.student2@meds.uwo.ca');
select pg_temp.mk('pgtap.community@meds.uwo.ca');
update public.profiles set role = 'community_admin' where email = 'pgtap.community@meds.uwo.ca';

insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-surgery', 'Pgtap Surgery Club', '{london}', '{specialty}'),
  ('pgtap-peds', 'Pgtap Peds Club', '{windsor}', '{specialty}');
insert into public.club_links (club_id, position, url) values
  (pg_temp.club('pgtap-surgery'), 1, 'https://example.com/old');
insert into public.club_execs (club_id, name, role_title, email, show_contact) values
  (pg_temp.club('pgtap-surgery'), 'Sample Exec', 'Treasurer', 'pgtap.exec1@meds.uwo.ca', true);
insert into public.club_roster (club_id, email, exec_name) values
  (pg_temp.club('pgtap-surgery'), 'pgtap.exec1@meds.uwo.ca', 'Sample Exec');

-- my_clubs
select pg_temp.act_as('pgtap.exec1@meds.uwo.ca');
select results_eq($$select slug from public.my_clubs()$$, $$values ('pgtap-surgery')$$, 'my_clubs lists the clubs I am rostered on');

-- save_club: fields, links and execs in one step
select lives_ok(format($$select public.save_club('%s', '{
  "description": "Saved description", "announcements": "", "club_email": "club@example.com",
  "campuses": ["london", "windsor"], "categories": ["specialty", "outreach"],
  "links": ["https://www.tiktok.com/@pgtap", "https://www.instagram.com/pgtap/"],
  "execs": [{"name": "Sample Exec", "role_title": "Co-President", "email": "PgTap.Exec1@meds.uwo.ca", "show_contact": true},
            {"name": "New Exec", "role_title": "VP Events", "email": "", "show_contact": false}]
}'::jsonb)$$, pg_temp.club('pgtap-surgery')), 'an exec saves their club');
select is((select description from public.clubs where slug = 'pgtap-surgery'), 'Saved description', 'the description is saved');
select is((select campuses::text from public.clubs where slug = 'pgtap-surgery'), '{london,windsor}', 'the campuses are saved');
select results_eq(format($$select url from public.club_links where club_id = '%s' order by position$$, pg_temp.club('pgtap-surgery')),
  $$values ('https://www.tiktok.com/@pgtap'), ('https://www.instagram.com/pgtap/')$$, 'the links are replaced, in order');
select results_eq(format($$select name, email, is_president from public.club_execs where club_id = '%s' order by position$$, pg_temp.club('pgtap-surgery')),
  $$values ('Sample Exec'::text, 'pgtap.exec1@meds.uwo.ca'::text, true), ('New Exec'::text, null::text, false)$$,
  'the execs are replaced, emails normalised, a co-president marked');
select throws_ok(format($$select public.save_club('%s', '{"description": "no"}'::jsonb)$$, pg_temp.club('pgtap-peds')),
  '42501', null, 'an exec cannot save another club');
select throws_ok(format($$select public.save_club('%s', '{"links": ["javascript:alert(1)"]}'::jsonb)$$, pg_temp.club('pgtap-surgery')),
  '23514', null, 'a non-web link is refused');
select throws_ok($$select public.apply_roster('[]'::jsonb)$$, '42501', null, 'an exec cannot replace the roster');
select throws_ok($$select public.clear_roster()$$, '42501', null, 'nor clear it');
reset role;

select pg_temp.act_as('pgtap.student2@meds.uwo.ca');
select results_eq($$select count(*)::int from public.my_clubs()$$, $$values (0)$$, 'a student on no roster has no clubs');
select throws_ok(format($$select public.save_club('%s', '{"description": "no"}'::jsonb)$$, pg_temp.club('pgtap-surgery')),
  '42501', null, 'a student cannot save a club');
reset role;

-- apply_roster: replaces the whole roster, refreshes shown execs, keeps the email choice
select pg_temp.act_as('pgtap.community@meds.uwo.ca');
select lives_ok(format($$select public.apply_roster('[
  {"club_id": "%1$s", "email": "pgtap.exec1@meds.uwo.ca", "exec_name": "Sample Exec", "role_title": "President"},
  {"club_id": "%1$s", "email": "pgtap.newexec@meds.uwo.ca", "exec_name": "Sample Newcomer", "role_title": "Treasurer"},
  {"club_id": "%2$s", "email": "PgTap.Student2@MEDS.uwo.ca", "exec_name": "Sample Peds", "role_title": "President"}
]'::jsonb)$$, pg_temp.club('pgtap-surgery'), pg_temp.club('pgtap-peds')), 'a community admin applies a roster');
select is((select count(*)::int from public.club_roster), 3, 'the roster is replaced, not added to');
select results_eq(format($$select name, show_contact, is_president from public.club_execs where club_id = '%s' order by position$$, pg_temp.club('pgtap-surgery')),
  $$values ('Sample Exec'::text, true, true), ('Sample Newcomer'::text, false, false)$$,
  'shown execs follow the roster and keep their email choice');
reset role;

select pg_temp.act_as('pgtap.student2@meds.uwo.ca');
select results_eq($$select slug from public.my_clubs()$$, $$values ('pgtap-peds')$$, 'a newly rostered exec gets their club at once');
reset role;

select pg_temp.act_as('pgtap.community@meds.uwo.ca');
select lives_ok($$select public.clear_roster()$$, 'a community admin clears the roster');
select is((select count(*)::int from public.club_roster), 0, 'nobody is on the roster after clearing');
reset role;

set local role anon;
select throws_ok($$select public.my_clubs()$$, '42501', null, 'signed-out visitors cannot call these');
reset role;

select * from finish();
rollback;
