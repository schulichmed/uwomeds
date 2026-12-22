-- Elections (Noor, 2026-12-21): the Chief Returning Officer's role. On its own because
-- Postgres can't use a new enum value in the same transaction that adds it.
alter type public.app_role add value if not exists 'elections_officer';

notify pgrst, 'reload schema';
