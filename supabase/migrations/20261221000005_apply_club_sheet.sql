-- The council's own exec sheet (Noor, 2026-12-21): one row per club with its type, campus,
-- execs and the primary contact who edits the club's page. apply_club_sheet replaces the whole
-- roster (the primary contacts become the only editors), replaces the listed execs of each
-- club in the sheet (keeping each exec's own choice to show their email), and sets the type
-- and campus where the sheet gives them. apply_roster (club, name, email, role) still works.
-- sheet: [{ club_id, campuses: [..] | null, categories: [..] | null,
--           execs: [{ name, email }], editors: [{ name, email }] }]
create function public.apply_club_sheet(sheet jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  shown jsonb;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the exec roster' using errcode = '42501';
  end if;

  select coalesce(jsonb_object_agg(e.club_id::text || ' ' || e.email, true), '{}'::jsonb) into shown
  from public.club_execs e
  where e.show_contact and e.email is not null;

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
         shown ? (club_id::text || ' ' || email)
  from (
    select (s->>'club_id')::uuid as club_id, public.normalise_email(e->>'email') as email,
           coalesce(e->>'name', '') as name, ord
    from jsonb_array_elements(sheet) as y(s),
         jsonb_array_elements(coalesce(s->'execs', '[]')) with ordinality as z(e, ord)
  ) n;
end
$$;

revoke execute on function public.apply_club_sheet(jsonb) from public, anon;
grant execute on function public.apply_club_sheet(jsonb) to authenticated;

notify pgrst, 'reload schema';
