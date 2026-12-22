# Switch-over: Tuesday, January 5, 2027

uwomeds.com moves from WordPress on Bluehost to this site, and MedFriend moves from schulichmed.github.io/preclerkship to uwomeds.com/medfriend. Decided by the IT Director on 2026-12-22. Plan Task 21, steps 2 to 16, in order.

**Who does what.** **Noor** = the IT Director (Cloudflare, Supabase, GitHub settings, Bluehost, Firebase, anything signed in as `schulichmed` or `hippoit@uwo.ca`). **Builder** = whoever writes the code (Claude or a volunteer), working only through pull requests. The builder never signs in to a dashboard and never holds a secret.

**When.** Start in the evening (about 6 pm), when few people use the site. Allow 3 hours. Keep the next day free for fixes.

## Must be done before January 5

Checked on 2026-12-22 with `gh` and public web requests, not from notes. Nothing on the day starts until every line is ticked.

**Settled on 2026-12-22 (Noor):**
- **Council approved the switch-over** (recorded in `docs/log/2026-27.md`).
- **Firebase:** `public-medfriend` is owned only by schulichmedfriend@gmail.com, part of the Council's own `schulichmed` account. No ownership move. Noor sets the deny-writes rules on the day, signed in as that account.
- **Private MedFriend repo:** stays under `schulichmed`, the Council's own GitHub account. At the switch-over `schulichmed/preclerkship` is renamed (suggested `schulichmed/medfriend`, to confirm) and made private, which frees the old name for the notice.
- **Backups and renewals** run from `main` (PR #37).

| # | Item | Owner | State on 2026-12-22 |
|---|---|---|---|
| 1 | **Banner PR** schulichmed/preclerkship#764 reviewed and merged, so readers get two weeks' notice | Noor (review as `schulichmed`) | Open. Must merge Dec 22 or 23 |
| 2 | **Secrets in `schulichmed/uwomeds`**: `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `BREVO_API_KEY`, `B2_KEY_ID`, `B2_APPLICATION_KEY`, `CLOUDFLARE_ANALYTICS_TOKEN` | Noor | 7 of 13 in. These 6 missing |
| 3 | **R2 for MedFriend decks**: switch on R2, create bucket `medfriend-decks`; add `CLOUDFLARE_API_TOKEN` (R2 Edit only) and `CLOUDFLARE_ACCOUNT_ID` to `schulichmed/preclerkship` | Noor | Not set up. preclerkship has no secrets |
| 4 | **Backups**: once the B2 secrets are in, **Actions, Backup, Run workflow** on `main` and see the file in B2 | Noor | Workflows on `main` since #37; not run yet (no B2 secrets) |
| 5 | **Sign-in email test**: 5 classmates on @meds.uwo.ca and 1 @uwo.ca address ask for a code on beta.uwomeds.com/login/. Pass = all 6 arrive in the inbox (not junk) within 2 minutes. If not, ask Western IT to allow `noreply@uwomeds.com` | Noor | Not recorded |
| 6 | **Private repo name**: confirm `schulichmed/medfriend` (used below) | Noor | Suggested, not confirmed |
| 7 | **Bookings and calendar work for real** (Tasks 10 and 11). Today they still use the demo's sample data in the browser | Builder, after Noor OKs the form wording and Facilities Assistance answers about the Confirm button | Not done |
| 8 | **Demo banner removed** | Builder: schulichmed/uwomeds#38 | Open |
| 9 | **Deploy `main` to production**: `ci.yml`, `deploy.yml` and `medfriend-nightly.yml` run on `main`; `pages.yml` stops publishing the old demo; `noindex` only off the beta | Builder | `deploy.yml` deploys only `build` and `redesign` |
| 10 | **MedFriend from a private repo**: `deploy.yml` checks out `vars.MEDFRIEND_REPO` with `MEDFRIEND_READ_TOKEN`; decks synced to R2; `MEDFRIEND_DECKS` binding; deck links point at `/medfriend/`; the default repo in `deploy.yml` and `src/lib/medfriend-report.ts` becomes `schulichmed/medfriend`; MedFriend's own links to its repo (`tools/build_hub.py`, `tools/report-worker/`) updated in a PR merged at the switch-over | Builder (after item 3) | Deck links still point at github.io, which becomes the notice on Jan 5 |
| 11 | **Old-address redirect** `/clubs_directory/` to `/clubs/` | Builder | 404 on the beta |
| 12 | **Beta sign-off**: Noor, the booking admin and a Windsor club exec try it and agree it's ready (Task 20 step 12), recorded in `docs/log/` | Noor | Not recorded |

**WordPress export: not needed before January 5.** This year's clubs and execs are already loaded from the exec sheet, accounts are made at first sign-in, and no roles come from the old site. The old records only have to be in the admin archive before WordPress is deleted on February 4. No export exists yet (none in the repos or on Noor's computer). Take it right after step 3 (forms off), so it holds every last entry; step 3 has the exact Bluehost clicks. The builder writes the importer (Task 19) in January; Noor runs it. The plan put the import before beta sign-off (Task 20 step 8), but nothing on the day depends on it. If you want old club logos on day one, export and import before instead.

## On the day

### Step 2. Merge `build` into `main` and point production at it (Noor)
1. Merge the open PRs on `build` that should go live, then check that CI on `build` is green.
2. GitHub, schulichmed/uwomeds, **Pull requests, New pull request**: base `main`, compare `build`. Title "Switch-over: build into main". Merge it with **Create a merge commit**. This is the one human merge.
3. **Actions** tab: wait for CI and then Deploy on `main` to finish green.
4. Cloudflare (hippoit@uwo.ca), **Workers & Pages, uwomeds, Settings, Builds & deployments, Production branch**: change `build` to `main`. Save. Open https://uwomeds.pages.dev and check it shows the new site.
5. Supabase, project uwomeds, **Authentication, URL Configuration**:
   - **Site URL**: `https://uwomeds.com`
   - **Redirect URLs**: add `https://uwomeds.com/**` and `https://www.uwomeds.com/**`. Keep `https://beta.uwomeds.com/**` until the rollback window ends.
6. Cloudflare, **Turnstile**, the uwomeds widget: check `uwomeds.com` is in its hostnames.

The custom domains are added in step 4, after WordPress is closed, because adding them changes DNS at once.

### Step 3. Close WordPress to new data (Noor)
1. Sign in to uwomeds.com/wp-admin.
2. **Settings, General**: untick **Anyone can register**. Save.
3. **WPForms, All Forms**: for the room booking (#3394), contact (#3101) and club event (#3413) forms, open each, **Settings, General**, and turn the form off (or move each form page to Draft under **Pages**).
4. Keep every file and the database. They are the rollback.
5. **Export the WordPress database.** Keep the file on your own computer only. Never in git, a drive shared with others, or chat.
   1. Find the database name: Bluehost, **Websites**, uwomeds.com, **Settings**, **Advanced**, **cPanel**. In cPanel, **File Manager**, `public_html`, right-click `wp-config.php`, **View**, and read the `DB_NAME` line. (Ignore any database starting `staging_`.)
   2. cPanel, **phpMyAdmin**. Click that database in the left list. Its tables start with `krr_`.
   3. **Export** tab, **Quick**, format **SQL**, **Export**. A `.sql` file downloads.
   4. Open the file's folder and check its size is not tiny (several MB is normal). Rename it `uwomeds-wordpress-2027-01-05.sql`.
   5. If phpMyAdmin times out: cPanel, **Backup**, **Download a MySQL Database Backup**, click the same database name. You get a `.sql.gz` file instead; that works too.

### Step 4. Point uwomeds.com at the new site (Noor)
1. Cloudflare, **Workers & Pages, uwomeds, Custom domains, Set up a custom domain**: `uwomeds.com`. Cloudflare offers to replace the `@` record. Confirm. The record becomes proxied (orange cloud).
2. Same for `www.uwomeds.com`.
3. Cloudflare, uwomeds.com, **Rules, Redirect Rules, Create rule**, "www to apex": when hostname equals `www.uwomeds.com`, redirect 301 to `https://uwomeds.com` with the path and query kept.
4. **Do not touch** `mail`, `MX`, SPF, DKIM, `_dmarc`, Brevo or any other record. They stay grey (DNS only), so the `uwomedsc` mailbox and sign-in emails keep working.
5. Wait until both domains say **Active** (usually under 10 minutes).

### Step 5. Smoke test (Noor, builder watching)
Use a private window. Tick each line.

- [ ] https://uwomeds.com shows the new site, padlock fine, no yellow demo strip. `http://` and `www.` both end on `https://uwomeds.com/`.
- [ ] Sign in with your @meds.uwo.ca address: the code arrives within 2 minutes; the email link opens a page with a Continue button.
- [ ] Sign in with an @uwo.ca address works too. A gmail address is refused.
- [ ] /clubs/ lists the clubs; open one; the filters work.
- [ ] As a club exec, edit your club and see the change.
- [ ] Submit a test room booking; Facilities Assistance (or you on `/admin/bookings/`) confirms it; it shows on /calendar/ and in the calendar feed.
- [ ] Send the contact form to yourself.
- [ ] Old addresses: `/home/`, `/register/`, `/council-2/`, `/clubs_directory/` land on the right page.
- [ ] Signed out, uwomeds.com/medfriend/ shows the MedFriend landing page with no questions; a deep link sends you to sign in.
- [ ] Signed in, MedFriend opens, a question saves progress, an Anki deck downloads.
- [ ] Your test email from another address reaches the `uwomedsc` mailbox.

If a line fails and can't be fixed tonight, go to **Rollback**. Do not start step 6.

### Step 6. MedFriend (Noor, unless marked builder)
Only after step 5 passes. Keep this order.

1. **Save the current Firestore rules.** Firebase console, project `public-medfriend`, **Firestore Database, Rules**: copy the text into a file on your computer. It is the MedFriend rollback.
2. **Merge schulichmed/preclerkship#760** (source download, licence, content notice). It is a draft: click **Ready for review**, approve as `schulichmed`, merge.
3. **Rename the repo and make it private.** GitHub, signed in as `schulichmed`, schulichmed/preclerkship, **Settings, General, Repository name**: `medfriend` (the confirmed name), **Rename**. Then **Danger Zone, Change visibility, Private**. History, issues and PRs come along. The github.io copy stops at this moment. GitHub redirects the old name to the new one until a new repo takes the old name in step 5; that is intended, so the old address shows the notice instead.
4. **Let the site read it.** As `schulichmed`: **Settings, Developer settings, Fine-grained tokens, Generate**, repository access only `schulichmed/medfriend`, permission **Contents: Read**, expiry 1 year. In schulichmed/uwomeds, **Settings, Secrets and variables, Actions**:
   - Secret `MEDFRIEND_READ_TOKEN` = that token.
   - Variable `MEDFRIEND_REPO` = `schulichmed/medfriend`.
   - Builder: merge the uwomeds and MedFriend PRs that change the repo name in code (item 10).
   - Anyone with a local clone: `git remote set-url origin https://github.com/schulichmed/medfriend.git`.
   - `MEDFRIEND_ISSUES_TOKEN` stays paused. Skip it.
   Then **Actions, Deploy, Run workflow** on `main`, and check uwomeds.com/medfriend/ still opens.
5. **The notice at the old address.** Builder prepares, Noor runs (signed in to `gh` as `schulichmed`):

   ```powershell
   gh repo create schulichmed/preclerkship --public --description "MedFriend has moved to uwomeds.com/medfriend"
   ```

   ```powershell
   $d = "$env:TEMP\preclerkship-notice"; git clone https://github.com/schulichmed/uwomeds.git "$d-src" --branch main --depth 1; New-Item -ItemType Directory -Force $d; Copy-Item "$d-src\notice\*" $d; New-Item "$d\.nojekyll" -ItemType File -Force; git -C $d init -b main; git -C $d add -A; git -C $d commit -m "The moved notice"; git -C $d remote add origin https://github.com/schulichmed/preclerkship.git; git -C $d push -u origin main
   ```

   ```powershell
   gh api -X POST repos/schulichmed/preclerkship/pages -f "source[branch]=main" -f "source[path]=/"
   ```

   Wait 2 minutes, then open https://schulichmed.github.io/preclerkship/ and an old deep link such as https://schulichmed.github.io/preclerkship/pom2/endo.html. Both show "MedFriend has moved". In a browser that used MedFriend, "Bring my progress to my account" carries the progress over.
6. **Firestore stops taking writes.** Firebase console, signed in as schulichmedfriend@gmail.com, `public-medfriend`, **Firestore Database, Rules**, replace with:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid}/{document=**} {
         allow read: if request.auth != null && request.auth.uid == uid;
         allow write: if false;
       }
     }
   }
   ```

   **Publish.**
7. **R2 decks** (needs items 3 and 10). Check that the Deploy run on `main` uploaded the decks (its log lists them), then sign in and download one deck from uwomeds.com/medfriend/.
8. **Retire the old Workers.** Cloudflare, the personal `schulichmed` account, **Workers & Pages**: delete `preclerkship-report` and `preclerkship-presence`.
9. **Access.** In `schulichmed/medfriend`, **Settings, Collaborators**: give the MedFriend maintainers Write. They get nothing on schulichmed/uwomeds.

### Step 7. Tell people (Noor)
The exec sheet is already uploaded, so club execs have access at first sign-in. Post in the council chat:

> The new uwomeds.com is live. Sign in with your Western email: you get a code, no password. Club execs can already edit their club. MedFriend is now at uwomeds.com/medfriend. If you used it at the old address, open the old link once on the same browser and press "Bring my progress to my account". Problems: hippoit@uwo.ca.

Record the switch-over in `docs/log/2026-27.md` (one line, no names).

## After the day

| Step | When | What | Owner |
|---|---|---|---|
| 8 | Jan 5 to Jan 19 | **Rollback window.** Watch sign-ins, bookings and MedFriend. If something breaks and can't be fixed the same day, follow Rollback | Noor and builder |
| 9 | Week of Jan 5 | Dated reminders in `renewals.yml`: delete WordPress Feb 4 2027; MedFriend notice repo and Firebase project deleted Jan 2028 | Builder (PR), Noor merges |
| 10 | By Jan 19 | Change every password in the transition PDF, then delete or archive the PDF | Noor |
| 10a | Jan 5 to Feb 4 | Run the old-site import (Task 19) from the export taken in step 3, and check the admin archive | Builder writes it, Noor runs it |
| 11 | Feb 4 2027 | Once the archive matches your WordPress backup: delete the WordPress files and database at Bluehost, then the backup on your computer. Bluehost hosting stays only for the `uwomedsc` mailbox | Noor |
| 12 | Before Mar 23 2027 | Elementor Pro auto-renew off (the account owner). Confirm CodeGuard isn't billed | Noor |
| 13 | May to early June 2027 | Domain transfer to Cloudflare Registrar (see `docs/runbooks/domain-and-dns.md`), at least 2 weeks before Jul 29 | Noor |
| 14 | Before handover | Someone other than Noor follows `START-HERE.md` to add a club editor, edit a page and restore a backup, without help | Next IT Director |
| 15 | At handover | Delete Noor's `CLAUDE_CODE_OAUTH_TOKEN`; the next IT Director chooses Claude or manual (`using-claude.md`) | Noor |
| 16 | May 2029 | Bluehost hosting lapses: remove its MX, `mail` and DKIM records and drop `a mx include:websitewelcome.com` from SPF | IT Director then |

## Rollback

**The site (minutes).** Use if step 5 fails, or anything serious in the two weeks after.
1. Cloudflare, **Workers & Pages, uwomeds, Custom domains**: remove `uwomeds.com` and `www.uwomeds.com`.
2. Cloudflare, uwomeds.com, **DNS, Records**: `A @ 50.87.140.26` and `CNAME www uwomeds.com`, both **DNS only** (grey). Turn off the www Redirect Rule.
3. WordPress: tick **Anyone can register** again and turn the three forms back on.
4. Supabase **Site URL** back to `https://beta.uwomeds.com`.
5. Anything people sent on the new site meanwhile stays in Supabase; re-enter it by hand. `main` can stay merged: the beta keeps running from it.

**MedFriend (only if step 6 was done).**
1. Firestore rules: paste back the text saved in step 6.1 and Publish.
2. Delete the notice repo: schulichmed/preclerkship, **Settings, Danger Zone, Delete**.
3. Rename `schulichmed/medfriend` back to `preclerkship`, make it public, then **Settings, Pages**: deploy from `main`, root.
4. Variable `MEDFRIEND_REPO` back to `schulichmed/preclerkship`.

## With Claude
Claude can check each blocker against GitHub and public web requests, open the builder PRs, and watch the smoke test. It never signs in to Cloudflare, Supabase, Firebase, Bluehost or GitHub settings, never merges `build` into `main`, and never runs a step above for Noor.
