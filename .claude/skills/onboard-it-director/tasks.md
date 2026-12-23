# Tasks

First **check** whether a task still needs doing, because this list can be out of date. Then do the Claude part. Leave the **person's part** to them.

## With a date

### Change old passwords
- **Check:** ask whether every account in `docs/overview/accounts.md` has had its password changed since the last handover.
- **Do:** find every workflow that uses `SUPABASE_DB_PASSWORD`. Explain what stops working between changing it in Supabase and updating it in GitHub, and give both sets of clicks in that order. Afterwards, read the Backup log to confirm a new backup was uploaded. Then list the other accounts, most important first.
- **Person's part:** change each password and save it in the password manager.

### Stop old renewals (CodeGuard January 10, 2027; Elementor Pro March 23, 2027)
- **Check:** ask whether auto-renew is off for each.
- **Do:** say where to look. The Bluehost domain registration and the `uwomedsc` mailbox must stay. Add any missing dates to `renewals.yml`, and update `costs-and-renewals.md`.
- **Person's part:** turn the renewals off.

### Save the old WordPress records (before January 21, 2027)
- **Check:** look for an importer (`scripts/import-old-site.ts`) and an admin archive page.
- **Do:** read Task 19 in `docs/planning/2026-10-24-uwomeds-revamp.md`. Compare it with the later record-keeping rule in `CLAUDE.md`, which keeps bookings for 1 year after the event. Recommend what is still worth saving and whether the date is realistic, then wait for an answer. Build with made-up data only: a dry run that prints counts, database tests and a runbook.
- **Person's part:** run it on their own computer and share only the counts. Never open the real export.

### Delete the old WordPress site (January 21, 2027, after the records are saved)
- **Check:** the saved counts match the export.
- **Do:** search the code and the public pages for anything loaded from the old site (`wp-content`, or the old address in `docs/runbooks/domain-and-dns.md`). List what must be true first. Leave the hosting account, domain, mailbox and mail records alone.
- **Person's part:** delete it. It can't be undone, so ask them to confirm first.

### Move the domain to Cloudflare (May to early June 2027)
- **Check:** look up who the registrar is.
- **Do:** follow `docs/runbooks/domain-and-dns.md`. Compare public DNS with the runbook and list differences. Check for a transfer lock, and warn them not to change the owner details first. Afterwards, check nameservers, mail records, the site and sign-in email, then update the runbook and `renewals.yml`.
- **Person's part:** unlock the domain, get the code and pay.

### MedFriend key and clean-up (December 2027)
- **Check:** ask GitHub for the token's expiry date (the person can see it; you can't).
- **Do:** give the clicks for a new read-only token for `schulichmed/medfriend`. Read the Deploy log to confirm MedFriend was copied. Then find what still uses the old Firebase project or the "moved" notice, say what would stop working without them, and remove the leftover code.
- **Person's part:** make the token, and delete the Firebase project and the notice repository.

### Remove Bluehost's mail records (May 2029)
- **Do:** list which records go and which stay. Brevo's must stay, because sign-in codes need them. Write the final SPF record, and check there is only one.
- **Person's part:** edit the records in Cloudflare.

## No date

### Shared password manager
- **Do:** compare free or cheap ones for two people who hand over every year, using current pricing pages. Recommend one. List the entries to create, names only.

### Test a backup, and cover uploaded files
- **Check:** look for a recorded test restore in `docs/log/`.
- **Do:** follow `docs/runbooks/restore-a-backup.md` on a local Supabase, never the live one. Compare row counts per table, and never print rows. Fix the runbook. Then check whether uploaded files (logos, documents, speeches) are backed up. If not, suggest the simplest way, say which key it needs and what that key can reach, and wait for an answer.
- **Person's part:** download the two backup files, and delete them afterwards.

### Branch rules
- **Check:** read the repository's rulesets with `gh api`, without changing them.
- **Do:** say in plain words what they require, and whether they would block a pull request from `build` into `main` or a scheduled job. Give the clicks for any change. Talk about this in chat only.

### Usage check
- **Check:** does the Functions usage job run or skip?
- **Do:** if it skips, give the clicks for a Cloudflare token that can only read account analytics, saved as `CLOUDFLARE_ANALYTICS_TOKEN`. Then read the log and report usage against the free limit.

### Facilities Assistance
- **Do:** from the code, list what must be set so each campus can get a booking email, sign in and decide. The Windsor address isn't a Western one. Write a test plan with one booking per campus and one for both, including how to remove them.
- **Person's part:** check the admin pages and send the test bookings.

### The redesign branch
- **Check:** does it still exist, and does it deploy?
- **Do:** say how far behind it is and what it has that `build` doesn't, with screenshots. Recommend keeping or dropping it. If they drop it, take it out of `ci.yml`, `deploy.yml` and `medfriend-nightly.yml`.

### Tidy the handbook
- **Do:** check each page against the code. Known to be old: Backblaze (backups use Cloudflare R2), Google Calendar (the site has its own calendar), `schulichmed/preclerkship` as MedFriend's source (it is `schulichmed/medfriend`), `main` as a demo (it is live), and exec spreadsheets (execs come from transition reports). Leave `docs/log/` and `docs/planning/` alone, because they are history.

### Old Google calendar
- **Do:** find what still uses it, such as the `GOOGLE_` secrets in `deploy.yml` and `calendar-import.yml`. Remove what is safe. Draft a message on how to subscribe to the new calendar.
- **Person's part:** delete the calendar, or post a last event that points to the new one.

## Yearly handover
Compare `docs/runbooks/annual-handover.md` with `accounts.md` and the secrets the workflows use, and point out anything missing. Make one ordered checklist that says who does each step: outgoing, incoming or President. Include replacing keys, removing the outgoing person's access, and the yearly export and clean-up. End with a test that the new person can reach everything alone.

## Something is broken
1. Ask what happened, on which page, when, and whether it affects everyone. No names or emails.
2. Change nothing yet. Check that the site answers, then read the latest CI and Deploy runs and what was merged last.
3. Give the most likely cause and how sure you are.
4. If a recent change caused it, compare reverting with fixing. If it is Cloudflare, Supabase or Brevo, name the screen to open and what to look for.
5. For a fix, add a test that fails without it.

## Change or add something
Ask first whether an admin can already do it on the site. If it needs code, give a short plan: what changes, who can see or do what, and whether the database changes. Wait for an answer, then build it with tests and include phone and laptop screenshots in the pull request.
