-- MedFriend's Western-only sets on uwomeds.com: the Course Modules questions (one file per
-- block, b1.json ... resp.json) and the class ECGs (ecg.json). They are course material, so
-- they are never in either public repo. On schulichmed.github.io MedFriend reads them from
-- Firestore (gated/<block>/parts) for a verified @uwo.ca account; here they sit in a private
-- Storage bucket that only a signed-in, unblocked Western account can read, through
-- /api/medfriend/gated/. The files are uploaded in the Supabase dashboard
-- (docs/runbooks/medfriend.md); a site admin's account may write them too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medfriend-gated', 'medfriend-gated', false, 26214400, array['application/json'])
on conflict (id) do nothing;

-- A signed-in profile that is not blocked and is on a Western address (@uwo.ca or
-- @meds.uwo.ca). allowed_emails exceptions on other domains are left out: this is
-- course material, kept to Western accounts as MedFriend keeps it.
create function public.can_read_medfriend_gated() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.blocked and public.is_western_email(p.email)
  )
$$;
revoke execute on function public.can_read_medfriend_gated() from public;
grant execute on function public.can_read_medfriend_gated() to authenticated;

-- A file name is one block: lowercase letters, digits and hyphens, then .json.
create policy medfriend_gated_read on storage.objects for select to authenticated
  using (bucket_id = 'medfriend-gated' and name ~ '^[a-z0-9][a-z0-9-]{0,31}\.json$'
         and public.can_read_medfriend_gated());
create policy medfriend_gated_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'medfriend-gated' and name ~ '^[a-z0-9][a-z0-9-]{0,31}\.json$'
              and public.has_role('site_admin'));
create policy medfriend_gated_update on storage.objects for update to authenticated
  using (bucket_id = 'medfriend-gated' and public.has_role('site_admin'))
  with check (bucket_id = 'medfriend-gated' and name ~ '^[a-z0-9][a-z0-9-]{0,31}\.json$'
              and public.has_role('site_admin'));
create policy medfriend_gated_delete on storage.objects for delete to authenticated
  using (bucket_id = 'medfriend-gated' and public.has_role('site_admin'));

notify pgrst, 'reload schema';
