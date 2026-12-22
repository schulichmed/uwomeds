# Annual handover

Do this with the outgoing IT Director in April or May, before exams.

## Manual

**1. Move every account.** For each account in [accounts](../overview/accounts.md): sign in with hippoit@uwo.ca, change the password, set up two-factor sign-in on the new IT Director's phone, and remove the outgoing IT Director's phone and recovery email. The password manager goes to the new IT Director and the President.

**2. Replace the keys.** In Cloudflare, delete the deploy token and make a new one (Pages Edit, Workers R2 Storage Edit). In Supabase, make a new access token. Put both in GitHub (`schulichmed/uwomeds`, Settings, Secrets and variables, Actions), replacing `CLOUDFLARE_API_TOKEN` and `SUPABASE_ACCESS_TOKEN`. Run the Deploy workflow and check the site still works. Replace the Brevo and Backblaze keys the same way.

**3. Reset the clubs.** Get the new year's exec spreadsheet from the Community Relations Director and upload it ([onboard club execs](onboard-club-execs.md)). Uploading replaces last year's editors.

**4. Review roles.** Council positions get their roles from their shared mailboxes (hippo.president@uwo.ca and the rest, listed on `/admin/people/`), so a new council needs nothing set: change each mailbox's password and hand it on. On `/admin/people/`, take any hand-set roles off last year's people and give them to whoever still needs one: the CRO if there is one, and booking admin for Facilities Assistance as needed. Then update the lists on `/admin/recipients/` to match. [People and roles](../contacts/people-and-roles.md) shows who manages what. Remove outside approved emails nobody needs.

**5. Check the reminders.** Read `docs/overview/renewals.yml`; add anything new.

**6. Name the technical fallback.** For the year after handover, the fallback is the previous IT Director, plus an exec of the Open-Source Medicine or AI in Medicine club. Write the roles (not names) in [people and roles](../contacts/people-and-roles.md).

**7. Save and clear old records.** The site keeps only recent years ([the decision](../log/decisions/2026-12-22-keep-recent-records.md)). Ask each area to open `/admin/export/` and save its older years to the council's Google Drive: the VP Finance (budgets), the Community Relations Directors (club forms and transition documents), the booking admins (bookings) and the President or CRO (elections and speeches). Then, signed in as the IT Director, open the cleanup at the bottom of that page, check what's listed, and clear it.

**8. Write a log entry** in `docs/log/` for the new year.

### If the site is down
1. Post a notice on the council's usual channels.
2. Take room bookings by email to Facilities Assistance as before the site (London: ssmdroom@uwo.ca).
3. Check Cloudflare's and Supabase's status pages, then the latest Deploy run on GitHub.
4. Giving up on the site for good is a fresh council decision, not an IT Director's call.

## With Claude
Claude can check this list against the accounts page and draft the log entry as a pull request. It never holds passwords, keys or the Supabase service-role key, and never changes account settings.
