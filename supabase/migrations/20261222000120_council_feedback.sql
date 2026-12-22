-- Council feedback (Noor, 2026-12-22):
-- - Arashprit Sidhu's name was misspelt "Aarashprit" on the old site; fix it and the photo path.
-- - Tachycardia producers and the SGAAC Senior are council members; add them at the end of the
--   list. Page editors can reorder them on /edit/council/. Re-running adds nothing twice.
update public.content_items
set data = data || jsonb_build_object('name', 'Arashprit Sidhu', 'photo_path', '/images/council/arashprit-sidhu.webp')
where collection = 'council' and lower(btrim(data->>'name')) = 'aarashprit sidhu';

-- Noor's own photo (her choice, from the CMWIM team page).
update public.content_items
set data = data || jsonb_build_object('photo_path', '/images/council/noor-simsam.webp')
where collection = 'council' and lower(btrim(data->>'name')) = 'noor simsam'
  and coalesce(data->>'photo_path', '') = '';

insert into public.content_items (collection, slug, data, position)
select 'council', n.slug, jsonb_build_object('name', n.name, 'role', n.role),
       coalesce((select max(position) from public.content_items where collection = 'council'), 0) + n.ord
from (values
  (1, 'will-jeong', 'Will Jeong', 'Tachycardia Senior Producer'),
  (2, 'ryan-wong', 'Ryan Wong', 'Tachycardia Senior Producer'),
  (3, 'michelle-beyn', 'Michelle Beyn', 'Tachycardia Intermediate Producer'),
  (4, 'tina-dao', 'Tina Dao', 'Tachycardia Junior Producer'),
  (5, 'hayley-kupinsky', 'Hayley Kupinsky', 'SGAAC Senior')
) as n(ord, slug, name, role)
where not exists (
  select 1 from public.content_items c
  where c.collection = 'council' and lower(btrim(c.data->>'name')) = lower(n.name)
)
on conflict (collection, slug) do nothing;
