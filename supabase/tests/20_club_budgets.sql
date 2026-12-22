-- Club budgets (Noor, 2026-12-21): an exec sees and saves only their club's budget; the VP
-- Finance (finance_admin) and site admins see and review every club's; a plain student sees
-- none. Uses its own "pgtap." users and clubs; rolls back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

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
create function pg_temp.club(s text) returns uuid language sql as $$ select id from public.clubs where slug = s $$;
grant execute on function pg_temp.club(text) to authenticated;

select pg_temp.mk('pgtap.budgetexec@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.budgetstudent@meds.uwo.ca', 'student');
select pg_temp.mk('pgtap.finance@meds.uwo.ca', 'finance_admin');
select pg_temp.mk('pgtap.budgetit@uwo.ca', 'site_admin');

insert into public.clubs (slug, name, campuses, categories) values
  ('pgtap-budget-a', 'Pgtap Budget A', '{london}', '{specialty}'),
  ('pgtap-budget-b', 'Pgtap Budget B', '{windsor}', '{hobbies}');
insert into public.club_roster (club_id, email, exec_name) values
  (pg_temp.club('pgtap-budget-a'), 'pgtap.budgetexec@meds.uwo.ca', 'Sample Exec');
-- Club B already sent its budget.
insert into public.club_budgets (club_id, academic_year, club_name, misc, status, submitted_at)
values (pg_temp.club('pgtap-budget-b'), public.academic_year(), 'Pgtap Budget B',
  '[{"item": "Website", "quantity": "1", "cost": "60", "justification": "Renewal", "total": 60}]', 'submitted', now());

select is((select total_requested from public.club_budgets where club_id = pg_temp.club('pgtap-budget-b')), 60.00::numeric(12, 2),
  'the database adds up the total');
select lives_ok($$insert into public.notification_recipients (list, email) values ('budget', 'pgtap.finance.list@uwo.ca')$$,
  'there is a "budget" recipient list');

-- A rostered exec of club A
select pg_temp.act_as('pgtap.budgetexec@meds.uwo.ca');
select lives_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{
    "club_name": "Pgtap Budget A", "short_description": "Short.", "long_description": "Long.",
    "execs": [{"name": "Sample Exec", "email": "PGTAP.budgetexec@meds.uwo.ca"}, {"name": "", "email": ""}],
    "events": [
      {"name": "Sample Night", "date": "March", "location": "MSB", "london": "30-40", "windsor": "10", "description": "Fake.",
       "lines": [{"item": "Food", "cost": "20-25", "total": 100}, {"item": "Room", "cost": "", "total": 50.5}, {"item": "", "cost": "", "total": null}]},
      {"name": "", "date": "", "location": "", "london": "", "windsor": "", "description": "", "lines": []}],
    "misc": [{"item": "Newsletter", "quantity": "1", "cost": "400", "justification": "Yearly", "total": 60}],
    "club_fees": "0", "total_requested": 1}'::jsonb, false)$$,
  'an exec saves a draft of their club''s budget');
select results_eq($$select status, total_requested, jsonb_array_length(events), jsonb_array_length(events -> 0 -> 'lines'), execs -> 0 ->> 'email'
    from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')$$,
  $$values ('draft'::text, 210.50::numeric(12, 2), 1, 2, 'pgtap.budgetexec@meds.uwo.ca'::text)$$,
  'empty rows are dropped and the total is recomputed, whatever the page sent');
select results_eq($$select count(*)::int from public.club_budgets where club_id in (pg_temp.club('pgtap-budget-a'), pg_temp.club('pgtap-budget-b'))$$,
  $$values (1)$$, 'an exec sees only their own club''s budget');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-b'), '{"club_name": "X"}'::jsonb, false)$$,
  '42501', null, 'nor saves another club''s');
select throws_ok($$insert into public.club_budgets (club_id, academic_year) values (pg_temp.club('pgtap-budget-a'), '2030-31')$$,
  '42501', null, 'an exec can''t write the table directly');
select throws_ok($$update public.club_budgets set status = 'allocated', allocated = 9999$$,
  '42501', null, 'nor set their own status or allocated amount');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{
    "club_name": "Pgtap Budget A", "execs": [{"name": "Sample Exec", "email": "pgtap.budgetexec@meds.uwo.ca"}],
    "events": [{"name": "", "lines": [{"item": "Food", "cost": "5", "total": 5}]}]}'::jsonb, true)$$,
  '22023', 'event 1: give the event a name', 'submitting needs every event named');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{
    "club_name": "Pgtap Budget A", "execs": [{"name": "Sample Exec", "email": "pgtap.budgetexec@meds.uwo.ca"}],
    "events": [{"name": "Night", "lines": [{"item": "Food", "cost": "5", "total": "5"}]}]}'::jsonb, false)$$,
  '22023', null, 'a line total must be a number');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{
    "events": [{"name": "Night", "lines": [{"item": "Food", "total": 10.555}]}]}'::jsonb, false)$$,
  '22023', null, 'a line total has at most two decimals');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'),
    jsonb_build_object('events', (select jsonb_agg(jsonb_build_object('name', 'E' || g)) from generate_series(1, 6) g)), false)$$,
  '22023', 'at most 5 events', 'at most 5 events');
select is((public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{
    "club_name": "Pgtap Budget A", "execs": [{"name": "Sample Exec", "email": "pgtap.budgetexec@meds.uwo.ca"}],
    "events": [{"name": "Sample Night", "lines": [{"item": "Food", "cost": "20-25", "total": 100}]}],
    "misc": [{"item": "Newsletter", "total": 60}]}'::jsonb, true)) ->> 'status', 'submitted',
  'an exec submits the budget');
select results_eq($$select status, total_requested, submitter_email, submitted_at is not null from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')$$,
  $$values ('submitted'::text, 160.00::numeric(12, 2), 'pgtap.budgetexec@meds.uwo.ca'::text, true)$$,
  'the database stamps who sent it and when');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{"club_name": "Changed"}'::jsonb, false)$$,
  '55000', null, 'a sent budget can''t change');
select throws_ok($$select public.review_club_budget((select id from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')), 'allocated', 9999, '')$$,
  '42501', null, 'an exec can''t review a budget');
reset role;

-- A plain student
select pg_temp.act_as('pgtap.budgetstudent@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_budgets$$, $$values (0)$$, 'a plain student sees no budgets');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{"club_name": "X"}'::jsonb, false)$$,
  '42501', null, 'nor saves one');
select throws_ok($$select public.review_club_budget('00000000-0000-4000-8000-000000000000', 'declined', null, '')$$,
  '42501', null, 'nor reviews one');
reset role;

-- The VP Finance
select pg_temp.act_as('pgtap.finance@meds.uwo.ca');
select results_eq($$select count(*)::int from public.club_budgets where club_id in (pg_temp.club('pgtap-budget-a'), pg_temp.club('pgtap-budget-b'))$$,
  $$values (2)$$, 'the VP Finance sees every club''s budget');
select throws_ok($$select public.review_club_budget((select id from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')), 'allocated', null, '')$$,
  '22023', 'give the allocated amount', 'allocating needs an amount');
select lives_ok($$select public.review_club_budget((select id from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')), 'allocated', 150, ' Fund the night. ')$$,
  'the VP Finance allocates an amount with a note');
select throws_ok($$select public.save_club_budget(pg_temp.club('pgtap-budget-a'), '{"club_name": "X"}'::jsonb, false)$$,
  '42501', null, 'but can''t fill in a club''s budget');
reset role;

-- The exec sees what was allocated.
select pg_temp.act_as('pgtap.budgetexec@meds.uwo.ca');
select results_eq($$select status, allocated, finance_note from public.club_budgets where club_id = pg_temp.club('pgtap-budget-a')$$,
  $$values ('allocated'::text, 150.00::numeric(12, 2), 'Fund the night.'::text)$$,
  'the exec sees the allocated amount and the note');
reset role;

-- The IT Director
select pg_temp.act_as('pgtap.budgetit@uwo.ca');
select results_eq($$select count(*)::int from public.club_budgets where club_id in (pg_temp.club('pgtap-budget-a'), pg_temp.club('pgtap-budget-b'))$$,
  $$values (2)$$, 'a site admin sees every club''s budget');
select lives_ok($$select public.review_club_budget((select id from public.club_budgets where club_id = pg_temp.club('pgtap-budget-b')), 'draft', null, 'Please add your events.')$$,
  'and can open one again for the club to change');
reset role;

-- Signed out
set local role anon;
select throws_ok($$select count(*) from public.club_budgets$$, '42501', null, 'signed-out visitors can''t read budgets');
reset role;

select * from finish();
rollback;
