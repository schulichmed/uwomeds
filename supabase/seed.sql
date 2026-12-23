-- Fake accounts for local development and CI. No real people.
-- Roles come from allowed_emails (hippoit@uwo.ca) or are set below.
insert into public.allowed_emails (email, role, note) values
  ('booking.admin@meds.uwo.ca', 'booking_admin', 'fake seed account'),
  ('community@meds.uwo.ca', 'community_admin', 'fake seed account'),
  ('editor@meds.uwo.ca', 'page_editor', 'fake seed account'),
  ('research.editor@meds.uwo.ca', 'research_editor', 'fake seed account'),
  ('finance@meds.uwo.ca', 'finance_admin', 'fake seed account'),
  ('calendar@meds.uwo.ca', 'calendar_editor', 'fake seed account')
on conflict (email) do nothing;

insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', e, now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from unnest(array[
  'student1@meds.uwo.ca',
  'student2@meds.uwo.ca',
  'staff1@uwo.ca',
  'editor@meds.uwo.ca',
  'booking.admin@meds.uwo.ca',
  'community@meds.uwo.ca',
  'hippoit@uwo.ca'
]) as e;

-- Fake clubs (plan Tasks 4 and 5). student1 is on the Fake Surgery Club roster, student2 on
-- the Fake Peds Club roster (a club with no links).
insert into public.clubs (slug, name, description, campuses, categories) values
  ('fake-surgery-club', 'Fake Surgery Club', 'A fake club for local testing.', '{london}', '{specialty}'),
  ('fake-peds-club', 'Fake Peds Club', 'A fake club with no links.', '{windsor}', '{specialty}'),
  ('fake-wellness-club', 'Fake Wellness Club', 'A fake club on both campuses.', '{london,windsor}', '{hobbies}');
insert into public.club_links (club_id, position, url)
select id, 1, 'https://www.instagram.com/fakesurgeryclub/' from public.clubs where slug = 'fake-surgery-club'
union all
select id, 2, 'https://www.facebook.com/fakesurgeryclub' from public.clubs where slug = 'fake-surgery-club'
union all
select id, 1, 'https://example.com/fake-wellness' from public.clubs where slug = 'fake-wellness-club';
insert into public.club_execs (club_id, name, role_title, email, is_president, show_contact)
select id, 'Sample President', 'President', 'student1@meds.uwo.ca', true, true from public.clubs where slug = 'fake-surgery-club'
union all
select id, 'Sample Treasurer', 'Treasurer', 'student2@meds.uwo.ca', false, false from public.clubs where slug = 'fake-surgery-club';
insert into public.club_roster (club_id, email, exec_name, role_title)
select id, 'student1@meds.uwo.ca', 'Sample President', 'President' from public.clubs where slug = 'fake-surgery-club'
union all
select id, 'student2@meds.uwo.ca', 'Sample Peds Exec', 'President' from public.clubs where slug = 'fake-peds-club';

-- Fake booking recipients (plan Task 8). The real Facilities Assistance addresses are added on
-- /admin/recipients at the switch-over, never in seed data.
insert into public.notification_recipients (list, email) values
  ('booking_london', 'london.facilities@uwo.ca'),
  ('booking_london', 'shared.facilities@uwo.ca'),
  ('booking_windsor', 'windsor.facilities@uwo.ca'),
  ('booking_windsor', 'shared.facilities@uwo.ca');

-- Fake council content (plan Task 15).
insert into public.content_items (collection, slug, position, data) values
  ('page', 'fake-edit-page', 1, '{"title": "Fake Edit Page", "body_md": "Original fake text."}'),
  ('page', 'wellness', 0, '{"title": "Wellness Resource Hub", "body_md": "Fake wellness page for local testing.\n\n## Fake section\nSome text."}'),
  ('council', 'member-1', 0, '{"name": "Sample President", "role": "President"}'),
  ('council', 'member-2', 1, '{"name": "Sample VP Internal", "role": "VP Internal"}'),
  ('document', 'fake-constitution', 0, '{"title": "Fake Constitution", "url": "/documents/hippocratic-council-constitution.docx"}');

-- Fake research list address (plan Task 31).
insert into public.notification_recipients (list, email) values ('research', 'research.list@uwo.ca');

-- Fake club budget list address (club budgets).
insert into public.notification_recipients (list, email) values ('budget', 'finance.list@uwo.ca');

-- Fake council position page (VP Internal), in place of the TOR text a migration loads.
insert into public.content_items (collection, slug, position, mailbox, data) values
  ('position', 'vp-internal', 0, 'hippo.internal@uwo.ca', '{"about_md": "Fake text: the VP Internal runs council meetings.", "involved_md": "Fake text: email us to help."}')
on conflict (collection, slug) do update set data = excluded.data;
