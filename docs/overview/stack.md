# The stack, service by service

For the next IT Director. For each service: what it is in plain words, what the site uses it for, what you do at handover, and what happens if it stops. Status as of December 2026. Logins and keys are in the council's password manager, never here. Every account belongs to **hippoit@uwo.ca** ([accounts](accounts.md)).

How it fits together: the code lives on **GitHub**. When a change is merged, **GitHub Actions** builds the site with **Astro** and sends it to **Cloudflare Pages**, which is what visitors reach. When someone signs in or fills in a form, the site saves it in **Supabase**. **Brevo** sends the emails, and **Backblaze B2** keeps the nightly backup.

| Service | Used for | Cost | Account? |
|---|---|---|---|
| [Astro](#astro) | Turning the code into the website | Free software | No |
| [GitHub](#github) | The code, its history, pull requests | Free | Yes |
| [GitHub Actions](#github-actions) | Testing, deploying, scheduled jobs | Free | Part of GitHub |
| [Cloudflare](#cloudflare) | Hosting the site, the domain's DNS, spam check, MedFriend decks | Free (domain about $15/yr from mid-2027) | Yes |
| [Supabase](#supabase) | Database, sign-in, uploaded files | Free plan | Yes |
| [Brevo](#brevo) | Sending the site's emails | Free plan | Yes |
| [Backblaze B2](#backblaze-b2) | Nightly database backup | Free (first 10 GB) | Yes |
| [Microsoft Forms](#microsoft-forms) | Club reimbursements (finance's own form) | Western's Microsoft 365 | Finance team's |
| [Bluehost](#bluehost) | The domain until the transfer, the old WordPress site | Prepaid | Yes |
| [Claude](#claude) | Optional help writing changes | Hippo doesn't pay | No |

## Astro
**What it is:** the free, open-source web framework the site is written in. Not a service: nothing to sign in to or pay for.

**What we use it for:** it builds the pages. Pages that are the same for everyone (home, council, club directory) are built ahead of time. Pages that depend on who's signed in (club dashboards, budget form, admin pages) are built on each visit by Cloudflare.

**At handover:** nothing. A future IT Director only meets Astro when changing the site's code.

## GitHub
**What it is:** where the site's code is stored, with every change ever made. Organization `schulichmed`, repository `uwomeds`. MedFriend has its own private repository, `medfriend`.

**What we use it for:**
- Branches: `build` is the real site's working copy (deploys to the beta site), `main` is the live site after the switch-over, `redesign` is the fresh-look version.
- Every change is a pull request that a person reviews and merges.
- **Actions secrets** (Settings, Secrets and variables, Actions) hold every key the site needs: Cloudflare, Supabase, Brevo, Turnstile, Backblaze. They're never in files or chat.

**At handover:** make sure the new IT Director can sign in as the council account and that the outgoing one's personal account is removed. Replace the Cloudflare and Supabase tokens ([annual handover](../runbooks/annual-handover.md)).

**If it stopped:** the site keeps running, but nobody can change or deploy it.

## GitHub Actions
**What it is:** GitHub's robot. It runs jobs written in `.github/workflows/`.

**What we use it for:**
- `ci.yml`: tests every pull request (build, unit tests, database tests, browser tests).
- `deploy.yml`: after tests pass on `build`, applies database changes and publishes the site to Cloudflare.
- Scheduled jobs: `backup.yml` (nightly backup to Backblaze), `backup-check.yml` (warns if a backup is missing), `renewals.yml` (opens a GitHub issue before each renewal date), `keep-awake.yml` (one small daily request so the free Supabase project never pauses), `functions-usage.yml` (warns near Cloudflare's free limit), `medfriend-nightly.yml` (refreshes MedFriend).

**Watch out:** GitHub runs scheduled jobs only from `main`, so each scheduled workflow needs a copy there. GitHub also pauses schedules in a repository with no changes for 60 days; turn them back on in the Actions tab.

## Cloudflare
**What it is:** the company that hosts the site and answers for the uwomeds.com address.

**What we use it for:**
- **Pages** (project `uwomeds`): serves the site and runs its server pages. Set to fail closed, so if something breaks it refuses rather than showing the wrong thing.
- **DNS** for uwomeds.com: where the address and the email records point.
- **Registrar** (from mid-2027): holds the domain itself after the transfer from Bluehost, about $15 a year.
- **Turnstile:** the "are you human" check on public forms.
- **R2:** storage for MedFriend's large Anki decks.

**Free limit:** 100,000 server requests a day. A daily check opens an issue above 80,000 ([costs and renewals](costs-and-renewals.md)).

**At handover:** delete the deploy token and make a new one, then update `CLOUDFLARE_API_TOKEN` in GitHub.

**If it stopped:** the site is down.

## Supabase
**What it is:** the database, sign-in and file storage, in Canada (Central).

**What we use it for:**
- **Database:** every form's answers (club budgets, transition reports, proposals, bookings, elections, research), club pages and exec rosters, council pages, accounts and roles, MedFriend progress.
- **Sign-in:** emails a 6-digit code to Western addresses. No passwords.
- **Storage:** uploaded files: club logos, transition documents, election speech recordings.
- **Who sees what** is decided in the database itself ("row-level security"), so a mistake on a page can't show someone else's data.

**Plan:** free. In December 2026 the database used 29 MB of 500 MB and files 0 of 1 GB. The site keeps only recent years (decision of 2026-12-22 in `docs/log/decisions/`), so it should stay well under. The paid plan (about US$25 a month) adds daily backups and no pausing; the council chose not to pay for it.

**Watch out:** a free project pauses after a week without activity. `keep-awake.yml` prevents that. If it ever pauses, sign in to Supabase and press Restore.

**Never:** give the service-role key (the master key) to anyone or anything, including Claude. It isn't in GitHub either.

**At handover:** make a new access token and update `SUPABASE_ACCESS_TOKEN` in GitHub.

**If it stopped:** pages load, but nobody can sign in and no form works.

## Brevo
**What it is:** the email-sending service, sending from `noreply@uwomeds.com`.

**What we use it for:** sign-in codes, and the short notices to council members ("A club sent its budget: see …"). Notices carry only a link, never the student's details.

**Plan:** free, 300 emails a day. Logs kept 1 month, servers in the EU.

**At handover:** replace the API key and update `BREVO_API_KEY` in GitHub.

**If it stopped:** nobody can sign in (no codes arrive) and no notices go out.

## Backblaze B2
**What it is:** low-cost file storage, in CA East (Toronto). Bucket `uwomeds-backup`.

**What we use it for:** `backup.yml` saves a full copy of the database there every night, kept 30 days. On Supabase's free plan this is the only backup. The yearly exports don't replace it: they cover only the forms, not club pages, council pages, rosters or accounts ([restore a backup](../runbooks/restore-a-backup.md)).

**Status (December 2026): not set up yet.** To set it up: make the account as hippoit@uwo.ca (Canada region), a private bucket `uwomeds-backup` with a lifecycle rule keeping 30 days, and a key limited to that bucket. Put the key in GitHub as `B2_KEY_ID` and `B2_APPLICATION_KEY`, then run the Backup workflow once and check a file appears.

**Gap:** uploaded files (transition documents, speeches) aren't in the backup, only the database.

**At handover:** replace the key and update both GitHub secrets.

## Microsoft Forms
**What it is:** the finance team's own form for club reimbursements, in Western's Microsoft 365.

**What we use it for:** clubs reach it from the "Club reimbursement form" step on their dashboard. Receipts, addresses and phone numbers stay off the site on purpose. The link is set on `/admin/club-forms/`. Not the IT Director's account.

## Bluehost
**What it is:** the old host. It holds the old WordPress site, the domain registration until the transfer, and the `uwomedsc` mailbox.

**Dates:** move the domain to Cloudflare from May to early June 2027 ([domain and DNS](../runbooks/domain-and-dns.md)). Domain paid to Jul 29 2027; hosting to May 20 2029, then let it lapse and remove its mail records. The renewal reminders workflow opens an issue before each date.

## Claude
**What it is:** an AI assistant that helped build the site and can draft fixes as pull requests.

**How we use it:** optional. It never merges its own changes, never holds the Supabase master key, and never reads booking data or form submissions. Hippo doesn't pay for it, and every runbook has a manual section that works without it.

## Who uses what on the site
The council roles are given on `/admin/people/`: page editor, booking admin, community admin (Community Relations Directors), research editor (VP Academic), elections (President or CRO), finance (VP Finance), site admin (IT Director). Club execs get their access from the yearly exec spreadsheet, not from a role.
