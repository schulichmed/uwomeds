-- The Vice Dean UME is now Dr. Wang (Noor, 2026-12-22). The President's "What this role does"
-- (loaded in 20261222000190 from the Spring 2026 TOR) still named the previous Vice Dean.
-- Only that phrase changes, and only where it is still there, so other edits on the site stay.
-- The update goes through content_keep_version, so the earlier text is kept as a version.

update public.content_items
set data = jsonb_set(data, '{about_md}', to_jsonb(replace(data->>'about_md', 'Vice Dean UME (currently Dr. Venance)', 'Vice Dean UME (currently Dr. Wang)')))
where collection = 'position'
  and slug = 'president'
  and data->>'about_md' like '%Vice Dean UME (currently Dr. Venance)%';
