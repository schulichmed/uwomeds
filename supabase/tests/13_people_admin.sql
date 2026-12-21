-- Plan Task 14: admin_people, admin_delete_user and the IT Director guard.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
create function pg_temp.uid(e text) returns uuid language sql as $$ select id from ids where name = e $$;

select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');
select pg_temp.mk('pgtap.community@uwo.ca', 'community_admin');
select pg_temp.mk('pgtap.leaver@meds.uwo.ca', 'student');
insert into ids select 'hippo', id from public.profiles where email = 'hippoit@uwo.ca';
insert into public.clubs (slug, name) values ('pgtap-people', 'Pgtap People Club');
insert into public.club_roster (club_id, email) select id, 'pgtap.leaver@meds.uwo.ca' from public.clubs where slug = 'pgtap-people';
insert into public.bookings (user_id, requester_name, requester_email, event_title, starts_at, ends_at, event_type, campus)
values (pg_temp.uid('pgtap.leaver@meds.uwo.ca'), 'Sample Leaver', 'pgtap.leaver@meds.uwo.ca', 'Sample talk', now(), now() + interval '1 hour', 'in_person', 'london');

select pg_temp.act_as('pgtap.community@uwo.ca');
select throws_ok($$select * from public.admin_people()$$, '42501', null, 'a community admin cannot list accounts');
select throws_ok(format($$select public.admin_delete_user('%s')$$, pg_temp.uid('pgtap.leaver@meds.uwo.ca')), '42501', null, 'a community admin cannot remove accounts');

reset role;
select pg_temp.act_as('pgtap.admin@uwo.ca');
select ok((select count(*) from public.admin_people() where email = 'pgtap.leaver@meds.uwo.ca') = 1, 'the IT Director lists accounts');
select throws_ok(format($$select public.admin_delete_user('%s')$$, pg_temp.uid('hippo')), '42501', null, 'hippoit@uwo.ca cannot be removed');
select throws_ok(format($$select public.admin_delete_user('%s')$$, pg_temp.uid('pgtap.admin@uwo.ca')), '42501', null, 'nobody removes their own account');
select throws_ok($$update public.profiles set role = 'student' where email = 'hippoit@uwo.ca'$$, '42501', null, 'hippoit@uwo.ca stays a site admin');
select throws_ok($$update public.profiles set blocked = true where email = 'hippoit@uwo.ca'$$, '42501', null, 'hippoit@uwo.ca cannot be blocked');
select lives_ok(format($$select public.admin_delete_user('%s')$$, pg_temp.uid('pgtap.leaver@meds.uwo.ca')), 'the IT Director removes an account');
reset role;

select is((select count(*)::int from auth.users where email = 'pgtap.leaver@meds.uwo.ca'), 0, 'the sign-in account is gone');
select is((select count(*)::int from public.club_roster where email = 'pgtap.leaver@meds.uwo.ca'), 0, 'their roster rows are gone');
select results_eq($$select user_id, requester_name from public.bookings where requester_email = 'pgtap.leaver@meds.uwo.ca'$$,
  $$values (null::uuid, 'Sample Leaver'::text)$$, 'their booking stays in the record with their name');

select * from finish();
rollback;
