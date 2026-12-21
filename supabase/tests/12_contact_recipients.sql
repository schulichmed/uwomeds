-- Plan Task 13: contact_recipients() gives the contact list, and only that list, to anyone.
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

insert into public.notification_recipients (list, email) values
  ('contact', 'pgtap.contact@uwo.ca'), ('booking_london', 'pgtap.london@uwo.ca');

set local role anon;
select ok('pgtap.contact@uwo.ca' in (select public.contact_recipients()), 'a visitor''s form reaches the contact list');
select ok('pgtap.london@uwo.ca' not in (select public.contact_recipients()), 'it never returns other lists');

select * from finish();
rollback;
