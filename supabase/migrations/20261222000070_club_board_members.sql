-- Club board access for every exec, plus helpers (Noor, 2026-12-21).
-- Until now only a club's roster editors (the sheet's primary contact) and club admins could
-- open its dashboard and task board. Now:
-- - Every exec in the club sheet (a club_execs row with an email) can use the club's
--   dashboard, task board and My clubs card: read, add, edit and move tasks and links.
-- - Execs can add helpers by Western email (club_board_members), at most 15 per club, and
--   remove them. Helpers get the board only, never page editing.
-- - Editing the public club page (save_club, the edit page, logo upload) stays with roster
--   editors and club admins: is_club_editor and the clubs/club_execs/club-media policies are
--   unchanged.
-- - Other clubs' execs, students and signed-out visitors see nothing (RLS below).
-- The club sheet upload (apply_club_sheet) never touches club_board_members, so applying the
-- sheet again keeps the helpers.

-- The sign-in domain rule (check_email_allowed in 20261106000001_profiles_roles.sql) without
-- the allowed_emails exceptions: helpers are Western addresses only.
create function public.is_western_email(e text) returns boolean
language sql immutable set search_path = ''
as $$ select coalesce(e ~ '^[^@\s]+@(meds\.)?uwo\.ca$', false) $$;

create table public.club_board_members (
  club_id uuid not null references public.clubs (id) on delete cascade,
  email text not null check (email = public.normalise_email(email) and public.is_western_email(email)),
  added_by uuid references auth.users (id) on delete set null default auth.uid(),
  added_at timestamptz not null default now(),
  primary key (club_id, email)
);
create index club_board_members_email on public.club_board_members (email);
create trigger normalise_email before insert or update on public.club_board_members
for each row execute function public.normalise_email_column();

-- At most 15 helpers per club.
create function public.club_board_members_limit() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (select count(*) from public.club_board_members where club_id = new.club_id) > 15 then
    raise exception 'a club has at most 15 helpers' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger club_board_members_limit after insert on public.club_board_members
for each row execute function public.club_board_members_limit();

-- True when the signed-in, not-blocked user is one of the club's execs: on its roster (the
-- primary contact) or in its exec list from the sheet with the same email.
create function public.is_club_exec(club uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.blocked
      and (exists (select 1 from public.club_roster r where r.club_id = club and r.email = p.email)
           or exists (select 1 from public.club_execs e where e.club_id = club and e.email = p.email))
  )
$$;

-- True for anyone who may use the club's dashboard and task board: an exec, a helper, or a
-- club admin (community and site admins).
create function public.is_club_member(club uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_club_exec(club)
    or public.is_club_admin()
    or exists (
      select 1 from public.profiles p
      join public.club_board_members m on m.email = p.email
      where m.club_id = club and p.id = auth.uid() and not p.blocked
    )
$$;

alter table public.club_board_members enable row level security;

-- Everyone on the board sees who else is on it; only execs and club admins change it.
create policy club_board_members_read on public.club_board_members for select to authenticated
  using (public.is_club_member(club_id));
create policy club_board_members_add on public.club_board_members for insert to authenticated
  with check ((public.is_club_exec(club_id) or public.is_club_admin()) and added_by = auth.uid());
create policy club_board_members_remove on public.club_board_members for delete to authenticated
  using (public.is_club_exec(club_id) or public.is_club_admin());

revoke all on public.club_board_members from public, anon;
grant select, insert, delete on public.club_board_members to authenticated;

-- The task board and its links: every member, not only roster editors.
drop policy club_tasks_read on public.club_tasks;
drop policy club_tasks_add on public.club_tasks;
drop policy club_tasks_change on public.club_tasks;
drop policy club_tasks_remove on public.club_tasks;
drop policy club_board_links_read on public.club_board_links;
drop policy club_board_links_add on public.club_board_links;
drop policy club_board_links_change on public.club_board_links;
drop policy club_board_links_remove on public.club_board_links;

create policy club_tasks_read on public.club_tasks for select to authenticated
  using (public.is_club_member(club_id));
create policy club_tasks_add on public.club_tasks for insert to authenticated
  with check (public.is_club_member(club_id));
create policy club_tasks_change on public.club_tasks for update to authenticated
  using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));
-- Timeline steps can't be deleted (the dashboard would only add them back).
create policy club_tasks_remove on public.club_tasks for delete to authenticated
  using (step is null and public.is_club_member(club_id));

create policy club_board_links_read on public.club_board_links for select to authenticated
  using (public.is_club_member(club_id));
create policy club_board_links_add on public.club_board_links for insert to authenticated
  with check (public.is_club_member(club_id));
create policy club_board_links_change on public.club_board_links for update to authenticated
  using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));
create policy club_board_links_remove on public.club_board_links for delete to authenticated
  using (public.is_club_member(club_id));

-- My clubs (header link and /clubs/mine/): every club the user is an exec of or helps with,
-- and whether they can edit its public page (roster editor).
drop function public.my_clubs();
create function public.my_clubs()
returns table (slug text, name text, can_edit boolean)
language sql stable security definer set search_path = ''
as $$
  with me as (select p.email from public.profiles p where p.id = auth.uid() and not p.blocked),
  ids as (
    select r.club_id from public.club_roster r join me on me.email = r.email
    union select e.club_id from public.club_execs e join me on me.email = e.email
    union select m.club_id from public.club_board_members m join me on me.email = m.email
  )
  select c.slug, c.name,
         exists (select 1 from public.club_roster r join me on me.email = r.email where r.club_id = c.id)
  from public.clubs c
  where c.id in (select club_id from ids) and not c.archived
  order by c.name
$$;

-- Who can see a club's board, for the dashboard's panel. Members only (empty otherwise).
-- Execs come from the sheet's exec list (name and role; no email), marked when they also
-- edit the club page. Helpers are listed by email, since that is how they were added.
create function public.club_board_people(club uuid)
returns table (kind text, name text, role_title text, email text, edits_page boolean, added_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select * from (
    select 'exec'::text, e.name, e.role_title, null::text,
           exists (select 1 from public.club_roster r where r.club_id = club and r.email = e.email),
           null::timestamptz
    from public.club_execs e
    where e.club_id = club and e.email like '%@%'
    union all
    select 'helper', '', '', m.email, false, m.added_at
    from public.club_board_members m
    where m.club_id = club
  ) people
  where public.is_club_member(club)
$$;

revoke execute on function public.club_board_members_limit() from public, anon, authenticated;
revoke execute on function public.is_club_exec(uuid), public.is_club_member(uuid), public.my_clubs(),
  public.club_board_people(uuid) from public, anon;
grant execute on function public.is_club_exec(uuid), public.is_club_member(uuid), public.my_clubs(),
  public.club_board_people(uuid) to authenticated;

notify pgrst, 'reload schema';
