-- MedFriend's visit counter: devices counted once, ten new ones a day per account, ids private.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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

select pg_temp.mk('pgtap.visit1@meds.uwo.ca');
select pg_temp.mk('pgtap.visit2@meds.uwo.ca');
create temp table base as select count(*) as n from public.medfriend_visitors;
grant select on base to authenticated;

select pg_temp.act_as('pgtap.visit1@meds.uwo.ca');
select is(public.medfriend_visit('pgtapdevice01'), (select n + 1 from base), 'a new device is counted');
select is(public.medfriend_visit('pgtapdevice01'), (select n + 1 from base), 'the same device is not counted twice');
select is(public.medfriend_visit('Not An Id!'), null, 'a malformed id is refused');
select is((select count(*)::int from generate_series(0, 9) g where public.medfriend_visit('pgtapdevice1' || g) is not null), 10, 'each call answers');
select is(public.medfriend_visit('pgtapdevice01'), (select n + 10 from base), 'ten new devices a day per account');
select is(public.medfriend_visit('pgtapdevice99'), (select n + 10 from base), 'the eleventh is not counted');
select throws_ok($$select count(*) from public.medfriend_visitors$$, '42501', null, 'readers cannot read the ids');
reset role;

select pg_temp.act_as('pgtap.visit2@meds.uwo.ca');
select is(public.medfriend_visit('pgtapdevice99'), (select n + 11 from base), 'another account has its own limit');
reset role;

set role anon;
select throws_ok($$select public.medfriend_visit('pgtapdevice77')$$, '42501', null, 'signed-out callers cannot add a device');
reset role;

select * from finish();
rollback;
