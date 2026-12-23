-- Extra site roles from the terms of reference (Noor, 2026-12-22):
--   VP Communications  calendar editor  (TOR: update the online Events Calendar with Community Relations)
--   VP Internal        page editor      (SAC student guides, Wellness Roundtable)
--   VP Academic        page editor      (academic announcements and recruitment)
-- (Community Relations got the calendar in 180.) Keep src/data/council-mailboxes.ts in step.
update public.council_mailboxes set roles = '{page_editor,calendar_editor}' where email = 'hippo.comms@uwo.ca';
update public.council_mailboxes set roles = '{calendar_editor,page_editor}' where email = 'hippo.internal@uwo.ca';
update public.council_mailboxes set roles = '{research_editor,page_editor}' where email = 'hippo.academic@uwo.ca';

notify pgrst, 'reload schema';
