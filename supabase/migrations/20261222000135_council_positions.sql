-- Council position pages (Noor, 2026-12-22). Each council mailbox has a page at
-- /council/<slug>/ with two short texts, written once a year at handover: what the role does
-- and how to get involved. They live in content_items (collection 'position', one row per
-- mailbox, slug = the mailbox's slug, data {about_md?, involved_md?}), so every save keeps the
-- earlier version, the same as other council content.
-- Who edits a position's row: whoever is signed in with that position's mailbox, plus page
-- editors and the IT Director. One mailbox can never change another's page.

-- ---------- A fixed address for each position ----------

alter table public.council_mailboxes add column slug text unique
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60);

update public.council_mailboxes m set slug = s.slug from (values
  ('hippo.president@uwo.ca', 'president'),
  ('hippo.academic@uwo.ca',  'vp-academic'),
  ('hippo.external@uwo.ca',  'vp-external'),
  ('hippo.internal@uwo.ca',  'vp-internal'),
  ('hippo.finance@uwo.ca',   'vp-finance'),
  ('hippo.comms@uwo.ca',     'vp-communications'),
  ('hippo.events@uwo.ca',    'vp-events'),
  ('hippo.windsor@uwo.ca',   'vp-windsor'),
  ('hippo.it@uwo.ca',        'it-director'),
  ('hippo.clubs@uwo.ca',     'community-relations'),
  ('hippo.athletics@uwo.ca', 'athletics'),
  ('hippo.ghl@uwo.ca',       'global-health'),
  ('hippo.edi@uwo.ca',       'edi'),
  ('hippo.usc@uwo.ca',       'usc-rep'),
  ('hippo.oweek@uwo.ca',     'oweek'),
  ('hippo.tachy@uwo.ca',     'tachycardia')
) as s(email, slug)
where m.email = s.email;

alter table public.council_mailboxes alter column slug set not null;

-- ---------- Position content in content_items ----------

alter table public.content_items drop constraint content_items_collection_check;
alter table public.content_items add constraint content_items_collection_check
  check (collection in ('page', 'update', 'document', 'sponsor', 'council', 'position'));

alter table public.content_items
  add column mailbox text references public.council_mailboxes (email) on update cascade on delete cascade;
alter table public.content_items add constraint content_items_mailbox_check
  check ((collection = 'position') = (mailbox is not null));
create unique index content_items_one_per_mailbox on public.content_items (mailbox) where mailbox is not null;

-- Whether the signed-in user may edit this position's page: its own mailbox account, page
-- editors and the IT Director. Blocked accounts never.
create function public.can_edit_position(p_mailbox text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.can_edit_content() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.blocked and p_mailbox is not null and p.email = p_mailbox
  )
$$;

-- Who may write a content row: a position's row by that position, menu pages only the IT
-- Director (adding and removing), everything else page editors. A position's row must use the
-- mailbox's own slug, so /council/<slug>/ finds it.
create function public.content_row_ok(p_collection text, p_slug text, p_mailbox text, p_structural boolean) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when p_collection = 'position' then
      public.can_edit_position(p_mailbox)
      and p_slug = (select m.slug from public.council_mailboxes m where m.email = p_mailbox)
    when p_collection = 'page' and p_structural then public.has_role('site_admin')
    else public.can_edit_content()
  end
$$;

drop policy content_items_update on public.content_items;
drop policy content_items_insert on public.content_items;
drop policy content_items_delete on public.content_items;
create policy content_items_update on public.content_items for update to authenticated
  using (public.content_row_ok(collection, slug, mailbox, false))
  with check (public.content_row_ok(collection, slug, mailbox, false));
create policy content_items_insert on public.content_items for insert to authenticated
  with check (public.content_row_ok(collection, slug, mailbox, true));
create policy content_items_delete on public.content_items for delete to authenticated
  using (public.content_row_ok(collection, slug, mailbox, true));

-- Versions: readable by whoever may edit the item.
drop policy content_versions_select on public.content_versions;
create policy content_versions_select on public.content_versions for select to authenticated
  using (public.can_edit_content() or exists (
    select 1 from public.content_items i where i.id = item_id and i.mailbox is not null and public.can_edit_position(i.mailbox)
  ));

create or replace function public.content_history(p_item uuid)
returns table (version_id uuid, saved_at timestamptz, saved_by_email text, data jsonb, item_position int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.can_edit_content() or exists (
    select 1 from public.content_items i where i.id = p_item and i.mailbox is not null and public.can_edit_position(i.mailbox)
  )) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select null::uuid, i.updated_at, p.email, i.data, i.position
    from public.content_items i left join public.profiles p on p.id = i.updated_by
    where i.id = p_item;
  return query
    select v.id, v.saved_at, p.email, v.data, v.position
    from public.content_versions v left join public.profiles p on p.id = v.saved_by
    where v.item_id = p_item
    order by v.saved_at desc, v.id
    limit 50;
end
$$;

revoke execute on function public.content_row_ok(text, text, text, boolean) from public;
grant execute on function public.content_row_ok(text, text, text, boolean) to authenticated;
revoke execute on function public.can_edit_position(text) from public;
grant execute on function public.can_edit_position(text) to anon, authenticated;

notify pgrst, 'reload schema';
