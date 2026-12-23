-- Community Relations also keeps the events calendar (Noor, 2026-12-22), so club events can be
-- added and fixed by the person who works with the clubs. Keep src/data/council-mailboxes.ts in step.
-- (Renumbered from 180, which sorted below migrations already applied, so deploys stopped.)
update public.council_mailboxes
set roles = '{community_admin,calendar_editor}'
where email = 'hippo.clubs@uwo.ca';

notify pgrst, 'reload schema';
