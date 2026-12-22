-- Club budgets (Noor, 2026-12-21): the role that reviews them, the VP Finance. On its own
-- because Postgres can't use a new enum value in the same transaction that adds it.
alter type public.app_role add value if not exists 'finance_admin';

notify pgrst, 'reload schema';
