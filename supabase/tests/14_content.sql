-- Plan Task 15: council content and its versions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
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
select pg_temp.mk('pgtap.editor@meds.uwo.ca', 'page_editor');
select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');
insert into public.content_items (collection, slug, data) values ('page', 'pgtap-page', '{"title":"Old title","body_md":"Old"}');

set local role anon;
select ok((select count(*) from public.content_items where slug = 'pgtap-page') = 1, 'anyone can read content');
reset role;

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select is_empty($$update public.content_items set data = '{"title":"Hacked","body_md":""}' where slug = 'pgtap-page' returning 1$$,
  'a student cannot change a page');
reset role;

select pg_temp.act_as('pgtap.editor@meds.uwo.ca');
select isnt_empty($$update public.content_items set data = '{"title":"New title","body_md":"New"}' where slug = 'pgtap-page' returning 1$$,
  'a page editor changes a page');
select results_eq($$select v.data->>'title' from public.content_versions v join public.content_items i on i.id = v.item_id where i.slug = 'pgtap-page'$$,
  $$values ('Old title')$$, 'the earlier version is kept');
select is((select updated_by from public.content_items where slug = 'pgtap-page'), (select id from ids where name = 'pgtap.editor@meds.uwo.ca'),
  'the save records who made it');
select throws_ok($$insert into public.content_items (collection, slug, data) values ('page', 'pgtap-new', '{"title":"x","body_md":""}')$$,
  '42501', null, 'a page editor cannot add a menu page');
select is_empty($$delete from public.content_items where slug = 'pgtap-page' returning 1$$, 'a page editor cannot delete a page');
select lives_ok($$insert into public.content_items (collection, slug, data) values ('sponsor', 'pgtap-sponsor', '{"name":"Sample Sponsor"}')$$,
  'a page editor adds a sponsor');
select throws_ok($$insert into public.content_versions (item_id, collection, slug, data, position, saved_at)
  select id, collection, slug, data, 0, now() from public.content_items where slug = 'pgtap-page'$$, '42501', null, 'nobody writes versions directly');
reset role;

select pg_temp.act_as('pgtap.admin@uwo.ca');
select lives_ok($$insert into public.content_items (collection, slug, data) values ('page', 'pgtap-new', '{"title":"x","body_md":""}')$$,
  'the IT Director adds a page');

select * from finish();
rollback;
