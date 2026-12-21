-- Noor, 2026-12-22: exec names and emails are listed on club pages. Execs from the sheet now
-- show their email by default; an exec already listed for that club keeps their own choice
-- (they can still untick "Show my email" on the club's edit page).
create or replace function public.apply_club_sheet(sheet jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  shown jsonb;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the exec roster' using errcode = '42501';
  end if;

  select coalesce(jsonb_object_agg(e.club_id::text || ' ' || e.email, e.show_contact), '{}'::jsonb) into shown
  from public.club_execs e
  where e.email is not null;

  update public.clubs c
  set campuses = coalesce(
        (select array_agg(x::public.campus) from jsonb_array_elements_text(s->'campuses') as x), c.campuses),
      categories = coalesce(
        (select array_agg(x::public.club_category) from jsonb_array_elements_text(s->'categories') as x), c.categories)
  from jsonb_array_elements(sheet) as y(s)
  where c.id = (s->>'club_id')::uuid
    and (jsonb_typeof(s->'campuses') = 'array' or jsonb_typeof(s->'categories') = 'array');

  delete from public.club_roster where true;
  insert into public.club_roster (club_id, email, exec_name, role_title)
  select distinct on (club_id, email) club_id, email, exec_name, ''
  from (
    select (s->>'club_id')::uuid as club_id, public.normalise_email(e->>'email') as email,
           coalesce(e->>'name', '') as exec_name
    from jsonb_array_elements(sheet) as y(s), jsonb_array_elements(coalesce(s->'editors', '[]')) as z(e)
  ) r;

  delete from public.club_execs
  where club_id in (select (s->>'club_id')::uuid from jsonb_array_elements(sheet) as y(s));
  insert into public.club_execs (club_id, position, name, role_title, email, is_president, show_contact)
  select club_id, row_number() over (partition by club_id order by ord)::int, name, '', email, false,
         coalesce((shown ->> (club_id::text || ' ' || email))::boolean, true)
  from (
    select (s->>'club_id')::uuid as club_id, public.normalise_email(e->>'email') as email,
           coalesce(e->>'name', '') as name, ord
    from jsonb_array_elements(sheet) as y(s),
         jsonb_array_elements(coalesce(s->'execs', '[]')) with ordinality as z(e, ord)
  ) n;
end
$$;

-- The sheet Noor uploaded on 2026-12-22 went in with every email hidden (the old default).
-- No exec could have chosen yet, so list them all once.
update public.club_execs set show_contact = true where email is not null and not show_contact;

notify pgrst, 'reload schema';
