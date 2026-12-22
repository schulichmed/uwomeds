-- Council feedback (Noor, 2026-12-22): Jennifer Tran is also a Tachycardia Intermediate Producer.
-- She keeps her VP External Senior entry; this adds a second entry right after the last
-- Tachycardia row (or at the end of the list if there is none). The check is by name and role,
-- so her VP External entry doesn't stop it, and re-running adds nothing twice.
do $$
declare
  pos int;
begin
  if exists (
    select 1 from public.content_items c
    where c.collection = 'council'
      and ((lower(btrim(c.data->>'name')) = 'jennifer tran'
            and lower(btrim(c.data->>'role')) = 'tachycardia intermediate producer')
           or c.slug = 'jennifer-tran-tachycardia')
  ) then
    return;
  end if;

  select coalesce(
    (select max(position) from public.content_items where collection = 'council' and data->>'role' ilike 'tachycardia%'),
    (select max(position) from public.content_items where collection = 'council'),
    0
  ) into pos;

  update public.content_items set position = position + 1
  where collection = 'council' and position > pos;

  insert into public.content_items (collection, slug, data, position)
  values ('council', 'jennifer-tran-tachycardia',
          jsonb_build_object('name', 'Jennifer Tran', 'role', 'Tachycardia Intermediate Producer'), pos + 1);
end
$$;
