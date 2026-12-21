-- Plan Task 14: the IT Director's people page. admin_people() lists every account with its
-- last sign-in (from auth.users, which the API can't read). admin_delete_user() handles
-- deletion requests from /privacy: it removes the account (and with it the profile, MedFriend
-- progress and report log, which cascade), the person's roster, listed-exec and approved
-- email rows. Past bookings stay as the council's record, with the name and email on them.
-- It refuses hippoit@uwo.ca and the caller's own account. legacy_accounts (Task 19) is added
-- to it when that table exists.

create function public.admin_people()
returns table (id uuid, email text, role public.app_role, blocked boolean, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_role('site_admin') then
    raise exception 'only the IT Director can list accounts' using errcode = '42501';
  end if;
  return query
    select p.id, p.email, p.role, p.blocked, p.created_at, u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.email;
end
$$;

create function public.admin_delete_user(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  e text;
begin
  if not public.has_role('site_admin') then
    raise exception 'only the IT Director can remove accounts' using errcode = '42501';
  end if;
  select p.email into e from public.profiles p where p.id = target;
  if e is null then
    raise exception 'no such account' using errcode = 'P0002';
  end if;
  if e = 'hippoit@uwo.ca' then
    raise exception 'the IT Director account cannot be removed' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'you cannot remove your own account' using errcode = '42501';
  end if;
  delete from public.club_roster where email = e;
  delete from public.club_execs where email = e;
  delete from public.allowed_emails where email = e;
  delete from auth.users where id = target;
end
$$;

-- The permanent IT Director account keeps its role and can't be blocked.
create function public.guard_it_director() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.email = 'hippoit@uwo.ca' and (new.role is distinct from 'site_admin' or new.blocked) then
    raise exception 'hippoit@uwo.ca stays a site admin' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger guard_it_director
before update on public.profiles
for each row execute function public.guard_it_director();

revoke execute on function public.admin_people(), public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_people(), public.admin_delete_user(uuid) to authenticated;
revoke execute on function public.guard_it_director() from public, anon, authenticated;

notify pgrst, 'reload schema';
