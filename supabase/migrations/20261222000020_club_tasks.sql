-- Club dashboard and task board (Noor, 2026-12-21). Each club gets one task board per
-- academic year ('2026-27', starting September 1), modelled on the OSM board: tasks with a
-- status (to do, in progress, done), an owner, a due date, notes and one link. The club-year
-- timeline steps (proposal, training, budget, page update, reimbursements, booking,
-- transition report) are tasks with a `step` key, added by the dashboard the first time a
-- club's execs open it that year, so they show on the board too.
-- Board links are the club's own shortcuts (Google Drive folder, meeting notes and so on).
-- Only the club's rostered execs and club admins (community and site admins) read or write
-- either table. Nothing here is public.

create table public.club_tasks (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  academic_year text not null check (academic_year ~ '^\d{4}-\d{2}$'),
  step text check (step in ('proposal', 'training', 'budget', 'page', 'reimbursement', 'booking', 'transition')),
  title text not null check (length(trim(title)) between 1 and 200),
  owner text not null default '' check (length(owner) <= 100),
  due date,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  notes text not null default '' check (length(notes) <= 2000),
  link_url text check (link_url is null or (link_url ~ '^https?://[^\s]+$' and length(link_url) <= 500)),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  unique (club_id, academic_year, step)
);
create index club_tasks_club_year on public.club_tasks (club_id, academic_year);

create table public.club_board_links (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 80),
  url text not null check (url ~ '^https?://[^\s]+$' and length(url) <= 500),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index club_board_links_club on public.club_board_links (club_id);

-- A timeline step stays put: its club, year and step can't change, and updates are stamped.
create function public.club_tasks_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.club_id <> old.club_id or new.academic_year <> old.academic_year or new.step is distinct from old.step then
    raise exception 'a task stays with its club, year and step' using errcode = '23514';
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end
$$;
create trigger club_tasks_guard before update on public.club_tasks
  for each row execute function public.club_tasks_guard();

-- At most 100 tasks per club and year, and 12 board links per club.
create function public.club_board_limits() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_table_name = 'club_tasks' then
    if (select count(*) from public.club_tasks where club_id = new.club_id and academic_year = new.academic_year) > 100 then
      raise exception 'a club has at most 100 tasks a year' using errcode = '23514';
    end if;
  elsif (select count(*) from public.club_board_links where club_id = new.club_id) > 12 then
    raise exception 'a club has at most 12 board links' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger club_tasks_limit after insert on public.club_tasks
  for each row execute function public.club_board_limits();
create trigger club_board_links_limit after insert on public.club_board_links
  for each row execute function public.club_board_limits();

alter table public.club_tasks enable row level security;
alter table public.club_board_links enable row level security;

create policy club_tasks_read on public.club_tasks for select to authenticated
  using (public.is_club_editor(club_id) or public.is_club_admin());
create policy club_tasks_add on public.club_tasks for insert to authenticated
  with check (public.is_club_editor(club_id) or public.is_club_admin());
create policy club_tasks_change on public.club_tasks for update to authenticated
  using (public.is_club_editor(club_id) or public.is_club_admin())
  with check (public.is_club_editor(club_id) or public.is_club_admin());
-- Timeline steps can't be deleted (the dashboard would only add them back).
create policy club_tasks_remove on public.club_tasks for delete to authenticated
  using (step is null and (public.is_club_editor(club_id) or public.is_club_admin()));

create policy club_board_links_read on public.club_board_links for select to authenticated
  using (public.is_club_editor(club_id) or public.is_club_admin());
create policy club_board_links_add on public.club_board_links for insert to authenticated
  with check (public.is_club_editor(club_id) or public.is_club_admin());
create policy club_board_links_change on public.club_board_links for update to authenticated
  using (public.is_club_editor(club_id) or public.is_club_admin())
  with check (public.is_club_editor(club_id) or public.is_club_admin());
create policy club_board_links_remove on public.club_board_links for delete to authenticated
  using (public.is_club_editor(club_id) or public.is_club_admin());

revoke all on public.club_tasks, public.club_board_links from public, anon;
grant select, insert, update, delete on public.club_tasks, public.club_board_links to authenticated;

notify pgrst, 'reload schema';
