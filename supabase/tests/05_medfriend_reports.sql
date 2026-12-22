-- Plan Task 28: twenty MedFriend reports a day per reader, and the log stays private.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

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

select pg_temp.mk('pgtap.rep1@meds.uwo.ca');
select pg_temp.mk('pgtap.rep2@meds.uwo.ca');

select pg_temp.act_as('pgtap.rep1@meds.uwo.ca');
select is((select count(*)::int from generate_series(1, 20) g where public.medfriend_report_take()), 20, 'twenty reports in a day are allowed');
select is(public.medfriend_report_take(), false, 'the twenty-first is refused');
select throws_ok($$select count(*) from public.medfriend_report_log$$, '42501', null, 'readers cannot read the log');
reset role;

select pg_temp.act_as('pgtap.rep2@meds.uwo.ca');
select is(public.medfriend_report_take(), true, 'another reader has their own limit');
reset role;

set role anon;
select throws_ok($$select public.medfriend_report_take()$$, '42501', null, 'signed-out callers cannot take a report');
reset role;

select * from finish();
rollback;
