-- Plan Task 31: research opportunities.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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
select pg_temp.mk('pgtap.research@meds.uwo.ca', 'research_editor');
select pg_temp.mk('pgtap.editor@meds.uwo.ca', 'page_editor');
select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');

-- A study whose deadline has passed, already approved, and a declined one.
insert into public.research_opportunities (title, description, participation, contact_name, contact_email, deadline, status)
values ('Old study', 'x', 'online', 'Sample Researcher', 'old@example.com', current_date - 3, 'approved'),
       ('Declined study', 'x', 'online', 'Sample Researcher', 'declined@example.com', null, 'declined');

set local role anon;
select lives_ok($$select public.research_submit('{"title":"Sample study","description":"About sleep.","participation":"in_person","campuses":["london"],"contact_name":"Sample Researcher","contact_email":"Researcher@Example.com"}')$$,
  'anyone can submit through the form');
select is_empty($$select 1 from public.research_opportunities where title = 'Sample study'$$, 'a pending study is not public');
select is_empty($$select 1 from public.research_opportunities where title in ('Old study', 'Declined study')$$,
  'expired and declined studies are not public');
select throws_ok($$insert into public.research_opportunities (title, description, participation, contact_name, contact_email) values ('x','x','online','x','x@example.com')$$,
  '42501', null, 'nobody inserts directly');
select throws_ok($$select public.research_submit('{"title":"Late","description":"x","participation":"online","contact_name":"x","contact_email":"late@example.com","deadline":"2000-01-01"}')$$,
  '22023', null, 'a deadline in the past is refused');
select throws_ok($$select public.research_submit('{"title":"No campus","description":"x","participation":"in_person","contact_name":"x","contact_email":"nc@example.com"}')$$,
  '23514', null, 'in person needs a campus');
reset role;

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select is_empty($$update public.research_opportunities set status = 'approved' where title = 'Sample study' returning 1$$,
  'a student cannot approve');
reset role;

select pg_temp.act_as('pgtap.research@meds.uwo.ca');
select isnt_empty($$update public.research_opportunities set status = 'approved', manage_token_hash = repeat('a', 64) where title = 'Sample study' returning 1$$,
  'the VP Academic approves');
reset role;
select pg_temp.act_as('pgtap.editor@meds.uwo.ca');
select isnt_empty($$select 1 from public.research_opportunities where title = 'Declined study'$$, 'a page editor sees every submission');
reset role;
select pg_temp.act_as('pgtap.admin@uwo.ca');
select isnt_empty($$update public.research_opportunities set decision_note = 'ok' where title = 'Sample study' returning 1$$, 'the IT Director can edit');
reset role;

-- Back to signed out: forget the last user's claims too.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select results_eq($$select contact_email from public.research_opportunities where title = 'Sample study'$$,
  $$values ('researcher@example.com')$$, 'an approved study is public, with its contact');
select throws_ok($$select manage_token_hash from public.research_opportunities$$, '42501', null, 'the token hash is never readable');
select ok(public.research_manage_withdraw(repeat('a', 64)), 'the private link withdraws the listing');
select is_empty($$select 1 from public.research_opportunities where title = 'Sample study'$$, 'a withdrawn study disappears');
reset role;

select * from finish();
rollback;
