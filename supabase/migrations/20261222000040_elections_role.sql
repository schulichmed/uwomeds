-- Elections (Noor, 2026-12-21): the role that runs elections: the President, and the
-- Chief Returning Officer if the by-law names one (Noor: elections are the President's job). On its own because
-- Postgres can't use a new enum value in the same transaction that adds it.
alter type public.app_role add value if not exists 'elections_manager';

notify pgrst, 'reload schema';
