-- Council role mailboxes (Noor, 2026-12-22). Each council position has a shared Western
-- mailbox. Whoever signs in with that address gets the position's site roles, the same way club
-- execs get their club from the exec sheet: nothing is set by hand on /admin/people/.
-- The addresses are public contact addresses, not personal data. A role given by hand on
-- /admin/people/ still works: an account has its own role plus its mailbox's roles.
-- The list changes only by a migration (a pull request), so it has a history.
-- Keep it in step with src/data/council-mailboxes.ts (a unit test checks).

create table public.council_mailboxes (
  email text primary key check (email = public.normalise_email(email) and email ~ '^[^@]+@uwo\.ca$'),
  position text not null check (length(position) between 1 and 100),
  roles public.app_role[] not null default '{}',
  sort int not null unique
);

insert into public.council_mailboxes (sort, position, email, roles) values
  (1,  'President',                       'hippo.president@uwo.ca', '{page_editor,elections_manager}'),
  (2,  'VP Academic',                     'hippo.academic@uwo.ca',  '{research_editor}'),
  (3,  'VP External',                     'hippo.external@uwo.ca',  '{}'),
  (4,  'VP Internal',                     'hippo.internal@uwo.ca',  '{calendar_editor}'),
  (5,  'VP Finance',                      'hippo.finance@uwo.ca',   '{finance_admin}'),
  (6,  'VP Communications',               'hippo.comms@uwo.ca',     '{page_editor}'),
  (7,  'VP Events',                       'hippo.events@uwo.ca',    '{calendar_editor}'),
  (8,  'VP Windsor',                      'hippo.windsor@uwo.ca',   '{calendar_editor}'),
  (9,  'IT Director',                     'hippo.it@uwo.ca',        '{site_admin}'),
  (10, 'Community Relations',             'hippo.clubs@uwo.ca',     '{community_admin}'),
  (11, 'Athletic Director',               'hippo.athletics@uwo.ca', '{calendar_editor}'),
  (12, 'Global Health',                   'hippo.ghl@uwo.ca',       '{}'),
  (13, 'Equity, Diversity and Inclusion', 'hippo.edi@uwo.ca',       '{}'),
  (14, 'USC Rep',                         'hippo.usc@uwo.ca',       '{}'),
  (15, 'OWeek Coordinators',              'hippo.oweek@uwo.ca',     '{calendar_editor}'),
  (16, 'Tachycardia',                     'hippo.tachy@uwo.ca',     '{}');

-- Anyone may read the list (the council page shows it); nobody changes it through the API.
alter table public.council_mailboxes enable row level security;
create policy council_mailboxes_select on public.council_mailboxes for select to anon, authenticated using (true);
revoke insert, update, delete on public.council_mailboxes from anon, authenticated;

-- Every role the signed-in user holds: their own (first), then their mailbox's.
-- Null when signed out or blocked, like current_app_role().
create function public.current_app_roles() returns public.app_role[]
language sql stable security definer set search_path = ''
as $$
  select array[p.role] || coalesce(array(select r from unnest(m.roles) r where r <> p.role), '{}')
  from public.profiles p left join public.council_mailboxes m on m.email = p.email
  where p.id = auth.uid() and not p.blocked
$$;

-- Every RLS policy and admin function asks has_role(), so this one change gives mailbox roles
-- everywhere. Same signature, so the policies that use it stay as they are.
create or replace function public.has_role(variadic roles public.app_role[]) returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_app_roles() && roles, false) $$;

revoke execute on function public.current_app_roles() from public;
grant execute on function public.current_app_roles() to anon, authenticated;

-- A council mailbox account is never cleared as a stale account.
create or replace function public.retention_stale_accounts() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select u.id from auth.users u join public.profiles p on p.id = u.id
  where coalesce(u.last_sign_in_at, u.created_at) < now() - make_interval(years => (public.retention_rules() ->> 'account_years')::int)
    and p.role = 'student' and not p.blocked and p.email <> 'hippoit@uwo.ca'
    and not exists (select 1 from public.club_roster r where r.email = p.email)
    and not exists (select 1 from public.club_board_members m where m.email = p.email)
    and not exists (select 1 from public.allowed_emails a where a.email = p.email)
    and not exists (select 1 from public.council_mailboxes c where c.email = p.email)
$$;
revoke execute on function public.retention_stale_accounts() from public, anon, authenticated;

notify pgrst, 'reload schema';
