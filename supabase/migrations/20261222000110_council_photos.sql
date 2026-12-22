-- Council headshots carried over from the old WordPress council page (Noor, 2026-12-22).
-- The images live in the site itself under /images/council/. Only entries with no photo yet
-- are set, matched by name, so an editor's later choice is never overwritten.
update public.content_items c
set data = c.data || jsonb_build_object('photo_path', p.path)
from (values
  ('hashim al-bya', '/images/council/hashim-al-bya.webp'),
  ('deyaa almasri', '/images/council/deyaa-almasri.webp'),
  ('saahil bhalla', '/images/council/saahil-bhalla.webp'),
  ('jennifer tran', '/images/council/jennifer-tran.webp'),
  ('agam chauhan', '/images/council/agam-chauhan.webp'),
  ('pratham gupta', '/images/council/pratham-gupta.webp'),
  ('jessica wang', '/images/council/jessica-wang.webp'),
  ('david sebben', '/images/council/david-sebben.webp'),
  ('angela liu', '/images/council/angela-liu.webp'),
  ('aarashprit sidhu', '/images/council/aarashprit-sidhu.webp'),
  ('maya nagorski', '/images/council/maya-nagorski.webp'),
  ('kristian isa', '/images/council/kristian-isa.webp'),
  ('panav sharma', '/images/council/panav-sharma.webp'),
  ('jazlyn garcha', '/images/council/jazlyn-garcha.webp'),
  ('nour risha', '/images/council/nour-risha.webp')
) as p(name, path)
where c.collection = 'council'
  and lower(btrim(c.data->>'name')) = p.name
  and coalesce(c.data->>'photo_path', '') = '';
