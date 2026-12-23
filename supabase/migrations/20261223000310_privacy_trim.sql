-- Trims the live privacy page (Noor, 2026-12-23): the Backblaze B2 line goes (backups moved to
-- Cloudflare R2), the Google line goes, and section 8 (Your rights) goes, with 9 and 10
-- renumbered. The summary's "backups are in Toronto" becomes the wording src/data/policies.ts
-- already has. Each replacement does nothing where its text is no longer there, so other edits
-- made on the site stay, and content_keep_version keeps the earlier text as a version.

with trimmed as (
  select id,
    regexp_replace(
      regexp_replace(
        replace(data->>'body_md',
          'The database is in Canada and backups are in Toronto. Some service providers handle data outside Canada (section 5).',
          'The database is in Canada. Nightly backups are kept in North America, and some service providers handle data outside Canada (section 5).'),
        '- \*\*(Backblaze B2|Google):\*\*[^\n]*\n', '', 'g'),
      '## 8\. Your rights.*?(?=## 9\. )', '') as body
  from public.content_items
  where collection = 'page' and slug = 'privacy'
)
update public.content_items c
set data = jsonb_set(c.data, '{body_md}', to_jsonb(
  case when t.body like '%## 8. %' then t.body
  else replace(replace(t.body, '## 9. Information about other people', '## 8. Information about other people'), '## 10. Changes', '## 9. Changes')
  end))
from trimmed t
where c.id = t.id
  and t.body is distinct from c.data->>'body_md';
