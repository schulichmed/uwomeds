-- Noor, 2026-12-22: club event reports are gone (the old site's event report form was
-- dropped in 2026), so the unused "club_event" recipient list goes too.
delete from public.notification_recipients where list = 'club_event';
alter table public.notification_recipients drop constraint notification_recipients_list_check;
alter table public.notification_recipients add constraint notification_recipients_list_check
  check (list in ('booking_london', 'booking_windsor', 'contact', 'research'));

notify pgrst, 'reload schema';
