-- Plan Task 8: notification recipients. Students can't read them, booking admins can read
-- but not change them, the IT Director (site_admin) can do both.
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

select pg_temp.mk('pgtap.student1@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.booking@uwo.ca', 'booking_admin');
select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');
insert into public.notification_recipients (list, email) values ('booking_london', 'pgtap.london@uwo.ca');

select pg_temp.act_as('pgtap.student1@meds.uwo.ca');
select is((select count(*)::int from public.notification_recipients), 0, 'a student reads no recipients');
select throws_ok($$insert into public.notification_recipients (list, email) values ('contact', 'x@uwo.ca')$$,
  '42501', null, 'a student cannot add a recipient');

reset role;
select pg_temp.act_as('pgtap.booking@uwo.ca');
select ok((select count(*) from public.notification_recipients where email = 'pgtap.london@uwo.ca') = 1,
  'a booking admin reads the recipients');
select throws_ok($$insert into public.notification_recipients (list, email) values ('booking_london', 'x@uwo.ca')$$,
  '42501', null, 'a booking admin cannot add a recipient');
select is_empty($$delete from public.notification_recipients where email = 'pgtap.london@uwo.ca' returning 1$$,
  'a booking admin cannot remove a recipient');

reset role;
select pg_temp.act_as('pgtap.admin@uwo.ca');
select lives_ok($$insert into public.notification_recipients (list, email) values ('booking_windsor', 'pgtap.windsor@uwindsor.ca')$$,
  'the IT Director adds a recipient, even outside the sign-in domains');
select throws_ok($$insert into public.notification_recipients (list, email) values ('booking_windsor', 'pgtap.windsor@uwindsor.ca')$$,
  '23505', null, 'the same address is on a list only once');
select throws_ok($$insert into public.notification_recipients (list, email) values ('contact', 'Mixed@UWO.ca')$$,
  '23514', null, 'addresses are stored normalised');
select isnt_empty($$delete from public.notification_recipients where email = 'pgtap.london@uwo.ca' returning 1$$,
  'the IT Director removes a recipient');

select * from finish();
rollback;
