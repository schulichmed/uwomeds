-- Plan Task 11: the calendar editor role. On its own because Postgres can't use a new enum
-- value in the same transaction that adds it.
alter type public.app_role add value if not exists 'calendar_editor';

notify pgrst, 'reload schema';
