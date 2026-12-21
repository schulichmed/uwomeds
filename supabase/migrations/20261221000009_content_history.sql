-- Plan Task 16: the History panel on each edit page. The current version first, then up to
-- 50 earlier ones, with the saver's email (profiles are not readable to page editors).
create function public.content_history(p_item uuid)
returns table (version_id uuid, saved_at timestamptz, saved_by_email text, data jsonb, item_position int)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.can_edit_content() then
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

revoke execute on function public.content_history(uuid) from public, anon;
grant execute on function public.content_history(uuid) to authenticated;

notify pgrst, 'reload schema';
