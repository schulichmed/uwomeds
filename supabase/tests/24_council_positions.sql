-- Council position pages (2026-12-22): a position's own mailbox edits its page's two texts, and
-- only its page; page editors and the IT Director edit any; everyone reads them; every save
-- keeps a version.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
create function pg_temp.mk(e text, r public.app_role default 'student') returns void language plpgsql as $$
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

select pg_temp.mk('hippo.external@uwo.ca');
select pg_temp.mk('hippo.ghl@uwo.ca');
select pg_temp.mk('pgtap.student@meds.uwo.ca');
select pg_temp.mk('pgtap.editor@meds.uwo.ca', 'page_editor');
select pg_temp.mk('pgtap.admin@uwo.ca', 'site_admin');

-- Every mailbox has a fixed slug; a position row needs its mailbox, other content has none.
select is((select count(distinct slug)::int from public.council_mailboxes), 16, 'every mailbox has its own slug');
select is((select slug from public.council_mailboxes where email = 'hippo.external@uwo.ca'), 'vp-external', 'VP External is /council/vp-external/');
select throws_ok($$insert into public.content_items (collection, slug, data) values ('position', 'pgtap-no-mailbox', '{}')$$,
  '23514', null, 'a position row needs a mailbox');
select throws_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('page', 'pgtap-page-mb', '{"title":"x"}', 'hippo.ghl@uwo.ca')$$,
  '23514', null, 'other content has no mailbox');

-- The Fall 2025 Terms of Reference fill "What this role does" for the five roles it describes.
select is((select count(*)::int from public.content_items where collection = 'position'
  and slug in ('vp-finance', 'athletics', 'community-relations', 'global-health', 'it-director')
  and data->>'about_md' like '%portfolio%'), 5, 'the TOR roles have their text');
-- The Spring 2026 Terms of Reference fill nine more; OWeek and Tachycardia have no TOR yet.
select is((select count(*)::int from public.content_items where collection = 'position'
  and slug in ('president', 'vp-windsor', 'vp-academic', 'vp-internal', 'vp-external', 'vp-communications', 'vp-events', 'edi', 'usc-rep')
  and coalesce(data->>'about_md', '') <> ''), 9, 'the Spring 2026 TOR roles have their text');
select is((select count(*)::int from public.content_items where collection = 'position' and slug in ('oweek', 'tachycardia')), 0,
  'roles no TOR covers have no row yet');

-- Start VP External from an empty page, as a new position would.
delete from public.content_items where collection = 'position' and slug = 'vp-external';

-- The VP External mailbox writes its own page.
select pg_temp.act_as('hippo.external@uwo.ca');
select ok(public.can_edit_position('hippo.external@uwo.ca'), 'VP External may edit its own page');
select ok(not public.can_edit_position('hippo.ghl@uwo.ca'), 'but not Global Health''s');
select throws_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('position', 'not-its-slug', '{}', 'hippo.external@uwo.ca')$$,
  '42501', null, 'its row must use its own slug');
select lives_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('position', 'vp-external', '{"about_md":"We talk to other schools."}', 'hippo.external@uwo.ca')$$,
  'VP External writes what the role does');
select isnt_empty($$update public.content_items set data = '{"about_md":"We talk to other schools and CFMS.","involved_md":"Email us."}' where collection = 'position' and slug = 'vp-external' returning 1$$,
  'and changes its text');
select is((select count(*)::int from public.content_versions v join public.content_items i on i.id = v.item_id where i.collection = 'position' and i.slug = 'vp-external'), 1,
  'the earlier text is kept as a version');
select is((select count(*)::int from public.content_history((select id from public.content_items where collection = 'position' and slug = 'vp-external'))), 2,
  'and it reads its own history');

-- One mailbox cannot edit another's page.
select throws_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('position', 'global-health', '{"about_md":"x"}', 'hippo.ghl@uwo.ca')$$,
  '42501', null, 'VP External cannot write Global Health''s page');
reset role;

update public.content_items set data = '{"about_md":"Global health text."}' where collection = 'position' and slug = 'global-health';

select pg_temp.act_as('hippo.external@uwo.ca');
select is_empty($$update public.content_items set data = '{"about_md":"Hacked"}' where collection = 'position' and slug = 'global-health' returning 1$$,
  'VP External cannot change Global Health''s text');
select is_empty($$delete from public.content_items where collection = 'position' and slug = 'global-health' returning 1$$, 'or delete it');
select throws_ok($$update public.content_items set mailbox = 'hippo.ghl@uwo.ca', slug = 'global-health-2' where slug = 'vp-external'$$,
  '42501', null, 'or move its own row onto another page');
select throws_ok($$select public.content_history((select id from public.content_items where collection = 'position' and slug = 'global-health'))$$,
  '42501', null, 'or read another page''s history');
select is_empty($$update public.content_items set data = '{"title":"Hacked","body_md":""}' where collection = 'page' returning 1$$,
  'a mailbox with no roles cannot edit council pages');
reset role;

-- Students read but never write.
select pg_temp.act_as('pgtap.student@meds.uwo.ca');
select is((select data->>'about_md' from public.content_items where collection = 'position' and slug = 'vp-external'), 'We talk to other schools and CFMS.', 'anyone reads a position page');
select is_empty($$update public.content_items set data = '{"about_md":"Hacked"}' where collection = 'position' returning 1$$, 'a student cannot change one');
select throws_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('position', 'tachycardia', '{"about_md":"x"}', 'hippo.tachy@uwo.ca')$$,
  '42501', null, 'or write one');
reset role;

-- Page editors and the IT Director edit any position page.
select pg_temp.act_as('pgtap.editor@meds.uwo.ca');
select isnt_empty($$update public.content_items set data = '{"about_md":"Fixed by an editor."}' where collection = 'position' and slug = 'global-health' returning 1$$,
  'a page editor edits any position page');
reset role;
select pg_temp.act_as('pgtap.admin@uwo.ca');
select lives_ok($$insert into public.content_items (collection, slug, data, mailbox) values ('position', 'tachycardia', '{"about_md":"Written by the IT Director."}', 'hippo.tachy@uwo.ca')$$,
  'the IT Director writes any position page');
reset role;

select * from finish();
rollback;
