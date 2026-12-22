-- Plan Task 15: council content lives in Supabase, so page editors change it on the site
-- (Task 16) and every save keeps the earlier version.
-- data shapes (checked in src/lib/content.ts):
--   page {title, body_md}; update {title, date, body_md, attachment_path?};
--   document {title, category?, file_path?, url?}; sponsor {name, logo_path?, url?, tier?};
--   council {name, role, photo_path?}
-- Builder call: the council page stays a plain list in `position` order (Noor's call for the
-- demo: no reporting lines), so council rows carry no group or reports_to.

create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('page', 'update', 'document', 'sponsor', 'council')),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 262144),
  position int not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  unique (collection, slug)
);

create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.content_items (id) on delete cascade,
  collection text not null,
  slug text not null,
  data jsonb not null,
  position int not null,
  saved_by uuid references auth.users (id) on delete set null,
  saved_at timestamptz not null
);
create index content_versions_item on public.content_versions (item_id, saved_at desc);

-- Who may edit council content: page editors and the IT Director.
create function public.can_edit_content() returns boolean
language sql stable security definer set search_path = ''
as $$ select public.has_role('page_editor', 'site_admin') $$;

-- Before every update, keep the old row as a version, and stamp who saved the new one.
-- Deleted list entries keep their versions until the item row goes (cascade), so a delete
-- is final; Task 16 asks for a typed confirmation.
create function public.content_keep_version() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.content_versions (item_id, collection, slug, data, position, saved_by, saved_at)
  values (old.id, old.collection, old.slug, old.data, old.position, old.updated_by, old.updated_at);
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end
$$;

create trigger content_keep_version
before update on public.content_items
for each row execute function public.content_keep_version();

alter table public.content_items enable row level security;
alter table public.content_versions enable row level security;

create policy content_items_select on public.content_items for select to anon, authenticated using (true);
-- Pages: editors change them; adding or removing a menu page is an IT Director change.
create policy content_items_update on public.content_items for update to authenticated
  using (public.can_edit_content()) with check (public.can_edit_content());
create policy content_items_insert on public.content_items for insert to authenticated
  with check (case when collection = 'page' then public.has_role('site_admin') else public.can_edit_content() end);
create policy content_items_delete on public.content_items for delete to authenticated
  using (case when collection = 'page' then public.has_role('site_admin') else public.can_edit_content() end);

create policy content_versions_select on public.content_versions for select to authenticated
  using (public.can_edit_content());
revoke insert, update, delete on public.content_versions from anon, authenticated;
revoke all on public.content_versions from anon;

revoke execute on function public.content_keep_version() from public, anon, authenticated;
grant execute on function public.can_edit_content() to anon, authenticated;

-- Photos and documents that page editors upload (Task 16). Public to read.
insert into storage.buckets (id, name, public, file_size_limit)
values ('site-media', 'site-media', true, 20971520)
on conflict (id) do nothing;

create policy site_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and public.can_edit_content());
create policy site_media_update on storage.objects for update to authenticated
  using (bucket_id = 'site-media' and public.can_edit_content())
  with check (bucket_id = 'site-media' and public.can_edit_content());
create policy site_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and public.can_edit_content());

notify pgrst, 'reload schema';
