-- Plan Task 16: content history for page editors only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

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
insert into public.content_items (collection, slug, data) values ('page', 'pgtap-hist', '{"title":"One","body_md":""}');
insert into ids select 'item', id from public.content_items where slug = 'pgtap-hist';

select pg_temp.act_as('pgtap.editor@meds.uwo.ca');
update public.content_items set data = '{"title":"Two","body_md":""}' where slug = 'pgtap-hist';
select results_eq($$select data->>'title' from public.content_history((select id from ids where name = 'item'))$$,
  $$values ('Two'), ('One')$$, 'current version first, then the earlier one');
select is((select saved_by_email from public.content_history((select id from ids where name = 'item')) limit 1),
  'pgtap.editor@meds.uwo.ca', 'shows who saved the current version');
select ok((select version_id is null from public.content_history((select id from ids where name = 'item')) limit 1),
  'the current version has no version id');
reset role;

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select throws_ok($$select * from public.content_history((select id from ids where name = 'item'))$$, '42501', null,
  'a student cannot read the history');
reset role;

select * from finish();
rollback;
