-- MedFriend's Western-only sets: only a signed-in, unblocked Western account reads them,
-- and only a site admin writes them. Uses its own "pgtap." users and fake file names; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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

insert into public.allowed_emails (email, note) values ('pgtap.gated.guest@example.com', 'pgtap');
select pg_temp.mk('pgtap.gated.student@uwo.ca');
select pg_temp.mk('pgtap.gated.meds@meds.uwo.ca');
select pg_temp.mk('pgtap.gated.blocked@uwo.ca');
select pg_temp.mk('pgtap.gated.guest@example.com');
select pg_temp.mk('pgtap.gated.admin@uwo.ca');
update public.profiles set blocked = true where email = 'pgtap.gated.blocked@uwo.ca';
update public.profiles set role = 'site_admin' where email = 'pgtap.gated.admin@uwo.ca';

select is((select public from storage.buckets where id = 'medfriend-gated'), false, 'the bucket is private');

-- One stand-in file (no course data in this repo).
insert into storage.objects (bucket_id, name) values ('medfriend-gated', 'pgtap-b1.json');

create function pg_temp.seen() returns int language sql as $$
  select count(*)::int from storage.objects where bucket_id = 'medfriend-gated' and name = 'pgtap-b1.json'
$$;

select pg_temp.act_as('pgtap.gated.student@uwo.ca');
select is(pg_temp.seen(), 1, 'a Western student reads it');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('medfriend-gated', 'pgtap-b2.json')$$, '42501', null, 'but cannot upload');
reset role;

select pg_temp.act_as('pgtap.gated.meds@meds.uwo.ca');
select is(pg_temp.seen(), 1, 'a @meds.uwo.ca student reads it too');
reset role;

select pg_temp.act_as('pgtap.gated.blocked@uwo.ca');
select is(pg_temp.seen(), 0, 'a blocked account does not');
reset role;

select pg_temp.act_as('pgtap.gated.guest@example.com');
select is(pg_temp.seen(), 0, 'nor an allowed_emails account off the Western domains');
reset role;

set local role anon;
select is(pg_temp.seen(), 0, 'nor anyone signed out');
reset role;

select pg_temp.act_as('pgtap.gated.admin@uwo.ca');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('medfriend-gated', 'pgtap-b2.json')$$, 'a site admin uploads');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('medfriend-gated', '../b3.json')$$, '42501', null, 'only block-named files');
select is((select count(*)::int from storage.objects where bucket_id = 'medfriend-gated' and name like 'pgtap-%'), 2, 'and reads both');
reset role;

select * from finish();
rollback;
