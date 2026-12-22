-- Noor, 2026-12-22: Apply failed for the whole sheet ("cannot extract elements from a scalar",
-- 22023) when a club had a Club Type but a blank Campus, or the other way round. The page sends
-- null for the blank one, and jsonb_array_elements_text(null) throws, so nothing was applied.
-- Now each of campus and type is read only when the sheet gives it as a list; a blank one keeps
-- the club's current value. The rest is unchanged from 20261222000001_sheet_emails_shown.sql.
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
  set campuses = case when jsonb_typeof(s->'campuses') = 'array' then coalesce(
        (select array_agg(x::public.campus) from jsonb_array_elements_text(s->'campuses') as x), c.campuses)
        else c.campuses end,
      categories = case when jsonb_typeof(s->'categories') = 'array' then coalesce(
        (select array_agg(x::public.club_category) from jsonb_array_elements_text(s->'categories') as x), c.categories)
        else c.categories end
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

notify pgrst, 'reload schema';
