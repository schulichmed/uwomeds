-- The club task board, laid out like the OSM task board (Noor, 2026-12-21): tasks are grouped
-- into initiatives (an event, a project, "Club operations"), each with a date line and notes
-- and ideas. The club-year timeline steps form their own "Club year" group and have no
-- initiative. Same access as the board: the club's board members (is_club_member).

alter table public.club_tasks
  add column initiative text not null default '' check (length(initiative) <= 80 and initiative = trim(initiative));

create table public.club_board_initiatives (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80 and name = trim(name)),
  when_line text not null default '' check (length(when_line) <= 200),
  ideas text not null default '' check (length(ideas) <= 4000),
  created_at timestamptz not null default now()
);
create unique index club_board_initiatives_name on public.club_board_initiatives (club_id, lower(name));

-- At most 30 initiatives per club.
create function public.club_board_initiatives_limit() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (select count(*) from public.club_board_initiatives where club_id = new.club_id) > 30 then
    raise exception 'a club has at most 30 initiatives' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger club_board_initiatives_limit after insert on public.club_board_initiatives
for each row execute function public.club_board_initiatives_limit();

-- An initiative's name stays put once added (tasks refer to it by name).
create function public.club_board_initiatives_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.club_id <> old.club_id or new.name <> old.name then
    raise exception 'an initiative keeps its club and name' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger club_board_initiatives_guard before update on public.club_board_initiatives
for each row execute function public.club_board_initiatives_guard();

alter table public.club_board_initiatives enable row level security;
create policy club_board_initiatives_read on public.club_board_initiatives for select to authenticated
  using (public.is_club_member(club_id));
create policy club_board_initiatives_add on public.club_board_initiatives for insert to authenticated
  with check (public.is_club_member(club_id));
create policy club_board_initiatives_change on public.club_board_initiatives for update to authenticated
  using (public.is_club_member(club_id)) with check (public.is_club_member(club_id));
create policy club_board_initiatives_remove on public.club_board_initiatives for delete to authenticated
  using (public.is_club_member(club_id));

revoke all on public.club_board_initiatives from public, anon;
grant select, insert, update, delete on public.club_board_initiatives to authenticated;
revoke execute on function public.club_board_initiatives_limit(), public.club_board_initiatives_guard()
  from public, anon, authenticated;

-- The club year steps no longer name council roles as owners (Noor, 2026-12-21): "Club execs",
-- "VP Finance" and "Community Relations Director (Senior)" were who each form goes to, not
-- people in the club. Steps start unassigned so the club picks its own owner; owners a club
-- already chose are kept.
update public.club_tasks set owner = ''
where step is not null and owner in ('Club execs', 'VP Finance', 'Community Relations Director (Senior)');

notify pgrst, 'reload schema';
