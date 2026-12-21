-- This year's club types and club list (migration 20261221000004). The load runs on the beta
-- only; here it runs on the fake seed inside a transaction that is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

select enum_has_labels('public', 'club_category', array['specialty', 'teaching', 'outreach', 'hobbies', 'cultural'],
  'club types are the five on the 2026/27 list');

insert into public.clubs (slug, name, campuses, categories) values
  ('anesthesiology-interest-group', 'Old Anesthesiology Name', '{london}', '{teaching}'),
  ('law-in-medicine', 'Law in Medicine', '{london}', '{hobbies}');
update public.clubs set archived = true where slug = 'windsor-pocus-interest-group';

select lives_ok($$select public.load_club_list_2026()$$, 'the list loads');
select results_eq($$select name, categories::text, campuses::text, archived from public.clubs where slug = 'anesthesiology-interest-group'$$,
  $$values ('Anesthesiology Interest Group'::text, '{specialty}'::text, '{london}'::text, false)$$,
  'a listed club takes the list''s name and type and keeps its campus');
select results_eq($$select name, categories::text, campuses::text from public.clubs where slug = 'schulich-squash-club'$$,
  $$values ('Schulich Squash Club'::text, '{hobbies}'::text, '{}'::text)$$, 'a new club is added with no campus yet');
select is((select archived from public.clubs where slug = 'law-in-medicine'), true, 'a club not on the list is archived');
select is((select archived from public.clubs where slug = 'fake-surgery-club'), true, 'the fake seed clubs are archived too');
select is((select count(*)::int from public.clubs where not archived), 135, 'exactly the 135 listed clubs are shown');
select lives_ok($$select public.load_club_list_2026()$$, 'loading again changes nothing and does not fail');

select * from finish();
rollback;
