-- Plan Task 29: a carry-over token works once, for a signed-in reader, within the hour.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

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

select pg_temp.mk('pgtap.co1@meds.uwo.ca');

set role anon;
create temp table tok as select public.medfriend_carryover_put('{"nsq.fom.v1.b1":{"q1":{"lastTs":1}}}') as t;
create temp table old as select public.medfriend_carryover_put('{"nsq.fom.v1.b2":{}}') as t;
select throws_ok($$select count(*) from public.medfriend_carryover$$, '42501', null, 'signed out, the table itself is closed');
select throws_ok($$select public.medfriend_carryover_claim((select t from tok))$$, '42501', null, 'signed out, a token cannot be claimed');
reset role;
grant select on tok, old to authenticated;

update public.medfriend_carryover set expires_at = now() - interval '1 minute' where token = (select t from old);

select pg_temp.act_as('pgtap.co1@meds.uwo.ca');
select throws_ok($$select count(*) from public.medfriend_carryover$$, '42501', null, 'signed in, the table is still closed');
select is(public.medfriend_carryover_claim((select t from tok)), '{"nsq.fom.v1.b1":{"q1":{"lastTs":1}}}'::jsonb, 'a signed-in reader claims the payload');
select is(public.medfriend_carryover_claim((select t from tok)), null, 'only once');
select is(public.medfriend_carryover_claim((select t from old)), null, 'an expired token gives nothing');
reset role;

select throws_ok($$select public.medfriend_carryover_put('[1,2]')$$, '23514', null, 'the payload must be an object');

select * from finish();
rollback;
