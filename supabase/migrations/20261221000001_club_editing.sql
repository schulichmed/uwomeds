-- Plan Tasks 6 and 7: an exec saves their club in one step, and the Community Relations
-- Director replaces the exec roster in one step. Builder calls:
-- - save_club and apply_roster run as the caller (security invoker), so the Task 4 RLS
--   policies still decide what each person may change. They only bundle the writes into one
--   transaction, so a failed save never leaves a club half-changed.
-- - Applying a roster rewrites the shown exec list (names and roles) of every club in the
--   file, keeping each exec's "show my email" choice. Clubs not in the file keep theirs.

-- The clubs the signed-in user is rostered on (for the header's "My club" link).
create function public.my_clubs()
returns table (slug text, name text)
language sql stable security definer set search_path = ''
as $$
  select c.slug, c.name
  from public.club_roster r
  join public.profiles p on p.email = r.email
  join public.clubs c on c.id = r.club_id
  where p.id = auth.uid() and not p.blocked and not c.archived
  order by c.name
$$;

-- An exec's (or admin's) save of one club: its fields, links and shown execs.
-- fields: { description, announcements, club_email, campuses[], categories[], logo_path?,
--           links[], execs[{ name, role_title, email, show_contact }] }
create function public.save_club(club uuid, fields jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  n int;
begin
  update public.clubs c set
    description = coalesce(fields->>'description', ''),
    announcements = coalesce(fields->>'announcements', ''),
    club_email = nullif(fields->>'club_email', ''),
    campuses = array(select jsonb_array_elements_text(coalesce(fields->'campuses', '[]')))::public.campus[],
    categories = array(select jsonb_array_elements_text(coalesce(fields->'categories', '[]')))::public.club_category[],
    logo_path = case when fields ? 'logo_path' then nullif(fields->>'logo_path', '') else c.logo_path end
  where c.id = club;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'not allowed to edit this club' using errcode = '42501';
  end if;

  delete from public.club_links where club_id = club;
  insert into public.club_links (club_id, position, url)
  select club, ord::int, url
  from jsonb_array_elements_text(coalesce(fields->'links', '[]')) with ordinality as l(url, ord);

  delete from public.club_execs where club_id = club;
  insert into public.club_execs (club_id, position, name, role_title, email, is_president, show_contact)
  select club, ord::int, e->>'name', coalesce(e->>'role_title', ''), nullif(e->>'email', ''),
         coalesce(e->>'role_title', '') ~* '^\s*(co-?\s*)?president\s*$',
         coalesce((e->>'show_contact')::boolean, false)
  from jsonb_array_elements(coalesce(fields->'execs', '[]')) with ordinality as x(e, ord);
end
$$;

-- Replace the whole exec roster with the uploaded one.
-- roster: [{ club_id, email, exec_name, role_title }]
create function public.apply_roster(roster jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  shown jsonb;
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the exec roster' using errcode = '42501';
  end if;

  -- Keep each exec's own choice to show their email, keyed "<club id> <email>".
  select coalesce(jsonb_object_agg(e.club_id::text || ' ' || e.email, true), '{}'::jsonb) into shown
  from public.club_execs e
  where e.show_contact and e.email is not null;

  delete from public.club_roster where true;
  insert into public.club_roster (club_id, email, exec_name, role_title)
  select (r->>'club_id')::uuid, r->>'email', coalesce(r->>'exec_name', ''), coalesce(r->>'role_title', '')
  from jsonb_array_elements(roster) as x(r);

  delete from public.club_execs
  where club_id in (select (r->>'club_id')::uuid from jsonb_array_elements(roster) as x(r));
  insert into public.club_execs (club_id, position, name, role_title, email, is_president, show_contact)
  select club_id,
         row_number() over (partition by club_id order by ord)::int,
         exec_name, role_title, email,
         role_title ~* '^\s*(co-?\s*)?president\s*$',
         shown ? (club_id::text || ' ' || email)
  from (
    select (r->>'club_id')::uuid as club_id, public.normalise_email(r->>'email') as email,
           coalesce(r->>'exec_name', '') as exec_name, coalesce(r->>'role_title', '') as role_title, ord
    from jsonb_array_elements(roster) with ordinality as x(r, ord)
  ) n;
end
$$;

-- The summer reset: nobody edits a club until the next roster is applied.
create function public.clear_roster() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.is_club_admin() then
    raise exception 'only community admins can change the exec roster' using errcode = '42501';
  end if;
  delete from public.club_roster where true;
end
$$;

revoke execute on function public.my_clubs(), public.save_club(uuid, jsonb), public.apply_roster(jsonb),
  public.clear_roster() from public, anon;
grant execute on function public.my_clubs(), public.save_club(uuid, jsonb), public.apply_roster(jsonb),
  public.clear_roster() to authenticated;

-- Let the Supabase API see the new functions straight away.
notify pgrst, 'reload schema';
