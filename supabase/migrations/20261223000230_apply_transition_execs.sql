-- Next year's execs come from the club transition report, not a spreadsheet (Noor, 2026-12-23).
-- The report already names the incoming execs and the incoming webpage manager. A community
-- admin (Community Relations) or the IT Director applies a report on /admin/club-forms/: that
-- club's exec list becomes the incoming execs, and its page editor becomes the webpage manager.
-- Other clubs are untouched, and club board helpers (club_board_members) stay.
-- The exec spreadsheet upload (apply_club_sheet) still works as a fallback.

alter table public.club_transition_reports
  add column applied_at timestamptz,
  add column applied_by uuid references auth.users (id) on delete set null;

-- Only apply_transition_execs sets these; a new report never arrives already applied.
create function public.club_transition_not_applied() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.applied_at := null;
  new.applied_by := null;
  return new;
end
$$;
create trigger club_transition_not_applied before insert on public.club_transition_reports
  for each row execute function public.club_transition_not_applied();

-- Apply one report. Refused for an ending club, a report already applied, or one replaced by a
-- newer report from the same club this academic year.
create function public.apply_transition_execs(p_report uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  r public.club_transition_reports;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can apply transition reports' using errcode = '42501';
  end if;
  select * into r from public.club_transition_reports where id = p_report for update;
  if not found then
    raise exception 'there is no such transition report' using errcode = 'P0002';
  end if;
  if r.applied_at is not null then
    raise exception 'this report was already applied' using errcode = 'P0002';
  end if;
  if not r.continuing then
    raise exception 'this club is not continuing, so there are no incoming execs to apply' using errcode = '22023';
  end if;
  if exists (select 1 from public.club_transition_reports n
             where n.club_id = r.club_id and n.academic_year = r.academic_year and n.submitted_at > r.submitted_at) then
    raise exception 'this club sent a newer report this year; apply that one' using errcode = '22023';
  end if;

  delete from public.club_execs where club_id = r.club_id;
  insert into public.club_execs (club_id, position, name, role_title, email, is_president, show_contact)
  select r.club_id, ord::int, btrim(e->>'name'), '', nullif(public.normalise_email(coalesce(e->>'email', '')), ''), false, true
  from jsonb_array_elements(r.incoming_execs) with ordinality as x(e, ord)
  where length(btrim(coalesce(e->>'name', ''))) > 0;

  delete from public.club_roster where club_id = r.club_id;
  insert into public.club_roster (club_id, email, exec_name, role_title)
  values (r.club_id, r.maintainer_email, btrim(r.maintainer_name), 'Webpage manager');

  update public.club_transition_reports set applied_at = now(), applied_by = auth.uid() where id = r.id;
  return (select c.name from public.clubs c where c.id = r.club_id);
end
$$;

-- Apply the latest unapplied report of every continuing club for one academic year, for the
-- yearly turnover. Returns how many clubs were updated.
create function public.apply_all_transition_execs(p_year text) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  rid uuid;
  n int := 0;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can apply transition reports' using errcode = '42501';
  end if;
  for rid in
    select distinct on (t.club_id) t.id
    from public.club_transition_reports t
    where t.academic_year = p_year
    order by t.club_id, t.submitted_at desc
  loop
    if exists (select 1 from public.club_transition_reports t where t.id = rid and t.continuing and t.applied_at is null) then
      perform public.apply_transition_execs(rid);
      n := n + 1;
    end if;
  end loop;
  return n;
end
$$;

revoke execute on function public.apply_transition_execs(uuid), public.apply_all_transition_execs(text) from public, anon;
grant execute on function public.apply_transition_execs(uuid), public.apply_all_transition_execs(text) to authenticated;

notify pgrst, 'reload schema';
