-- Cloudflare Web Analytics is on for the site (Noor, 2026-12-23), so the privacy page no longer
-- says "no analytics". It now says visits are counted without cookies or internet addresses,
-- and names Cloudflare Web Analytics among the service providers. Only those four sentences
-- change, and only where they are still word for word, so other edits on the site stay. The
-- update goes through content_keep_version, so the earlier text is kept as a version.

update public.content_items
set data = jsonb_set(data, '{body_md}', to_jsonb(replace(replace(replace(replace(data->>'body_md', '- No advertising, no analytics, no tracking cookies. We never sell your information or use it to train AI.', '- No advertising and no tracking cookies. We count visits with Cloudflare Web Analytics, which uses no cookies and doesn''t identify you. We never sell your information or use it to train AI.'), '- **Automatically:** only the sign-in session cookie and short-lived server logs. No tracking or advertising cookies.', '- **Automatically:** the sign-in session cookie, short-lived server logs, and visit counts: which page was opened, when, the kind of browser and device, and roughly which country. The counts use no cookies and keep no internet address. No tracking or advertising cookies.'), 'Only to run the site: to sign you in, handle your requests, and show club and council information. **No advertising, no analytics, no tracking, no sale of your information, and it is never used to train AI.**', 'Only to run the site: to sign you in, handle your requests, and show club and council information. Visit counts show us, in total, which pages and MedFriend courses students use. **No advertising, no tracking across other sites, no sale of your information, and it is never used to train AI.**'), '- **Cloudflare:** hosting and spam protection on forms (worldwide).', '- **Cloudflare:** hosting, spam protection on forms, and Web Analytics, which counts visits without cookies or your internet address (worldwide).')))
where collection = 'page'
  and slug = 'privacy'
  and data->>'body_md' like '%no analytics%';
