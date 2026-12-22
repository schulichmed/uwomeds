-- Plan Task 31: the VP Academic's role. On its own because Postgres can't use a new enum value
-- in the same transaction that adds it.
alter type public.app_role add value if not exists 'research_editor';
