# Switch-over: tonight, Tuesday, December 22, 2026

uwomeds.com moves from WordPress on Bluehost to this site tonight. Noor moved it up from January 5 on 2026-12-22. **The MedFriend move** (the old schulichmed.github.io/preclerkship address becomes a notice) **is separate, on Monday 2027-01-04**; see its section below. Plan Task 21, steps 2 to 16.

**Who does what.** **Noor** = the IT Director (Cloudflare, Supabase, GitHub settings, Bluehost, anything signed in as `schulichmed` or `hippoit@uwo.ca`). **Builder** = whoever writes the code (Claude or a volunteer), working only through pull requests. The builder never signs in to a dashboard and never holds a secret.

## Tonight, in order

Allow 2 to 3 hours. Tick as you go. The details for each line are in "Tonight in detail".

- [ ] **0. Code ready.** Merge into `build`: #38 (demo banner off), #43 (`main` deploys the live site), #44 (old addresses). Then **Actions**: CI and Deploy on `build` green, and beta.uwomeds.com shows no yellow strip.
- [ ] **1. Sign-in email test** (10 minutes). Ask 5 classmates (@meds.uwo.ca) and 1 @uwo.ca person to request a code at https://beta.uwomeds.com/login/. All 6 must land in the inbox within 2 minutes. If any goes to junk or never arrives, stop here.
- [ ] **2. Merge `build` into `main`.** GitHub, schulichmed/uwomeds, **Pull requests, New pull request**, base `main`, compare `build`, **Create pull request**, **Merge pull request** (merge commit). **Actions**: wait for CI, then Deploy, on `main` to go green.
- [ ] **3. Production branch.** Cloudflare (hippoit@uwo.ca), **Workers & Pages, uwomeds, Settings, Builds & deployments, Production branch**: `main`, **Save**. Then **Actions, Deploy, Run workflow**, branch `main`, so production is built from `main`.
- [ ] **4. Supabase.** Project uwomeds, **Authentication, URL Configuration**: Site URL `https://uwomeds.com`; Redirect URLs add `https://uwomeds.com/**` and `https://www.uwomeds.com/**`. **Save**.
- [ ] **5. Turnstile.** Cloudflare, **Turnstile**, the uwomeds widget, **Settings**: `uwomeds.com` is in the hostnames.
- [ ] **6. Close WordPress.** uwomeds.com/wp-admin: **Settings, General**, untick **Anyone can register**, **Save**. Turn off the three forms (booking #3394, contact #3101, club event #3413). Tell Facilities Assistance that booking requests now come from the new site.
- [ ] **7. Export WordPress** (Bluehost, cPanel, phpMyAdmin, Export, Quick, SQL). File on your computer only.
- [ ] **8. Point the domain.** Cloudflare, **Workers & Pages, uwomeds, Custom domains, Set up a custom domain**: `uwomeds.com`, confirm. Again for `www.uwomeds.com`. Then uwomeds.com, **Rules, Redirect Rules**: `www.uwomeds.com` to `https://uwomeds.com`, 301, path kept. Touch no mail records. Wait for **Active**.
- [ ] **9. Smoke test** (the checklist in step 5 below). Any failure you can't fix tonight: **Rollback**.
- [ ] **10. Old demo off.** GitHub, schulichmed/uwomeds, **Settings, Pages, Unpublish site** (the demo at schulichmed.github.io/uwomeds).
- [ ] **11. Tell people.** Post the message in step 7 below. Add one line to `docs/log/2026-27.md`.

**Known gaps tonight** (decide before step 6):
- **Bookings:** confirming a booking and the calendar feed come with Task 11, which another session is building now. Until it lands, Facilities Assistance handles requests from the email alone.
- **Secrets:** `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` and `BREVO_API_KEY` are not in yet, so the contact and booking forms can't check for spam or send their emails. Sign-in codes are fine (they use Supabase's own Brevo settings). Add them before step 0 if you can (**Settings, Secrets and variables, Actions, New repository secret**).
- **Backups** (Cloudflare R2, Noor's choice instead of Backblaze; PRs #45 and #46): until the bucket and keys are in, there is no nightly backup. Noor: Cloudflare, **R2**, create the bucket `uwomeds-backup` with a 30-day lifecycle rule (bucket **Settings, Object lifecycle rules**: delete objects after 30 days); **R2, Manage API tokens**, an Object Read & Write token for that bucket only; add `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` as Actions secrets (`CLOUDFLARE_ACCOUNT_ID` is already there). Then **Actions, Backup, Run workflow** on `main` and check the file appears in the bucket.
- **Beta sign-off** by the booking admin and a Windsor club exec (Task 20 step 12) has not happened.

**Settled on 2026-12-22 (Noor):**
- **Council approved the switch-over** (recorded in `docs/log/2026-27.md`).
- **Firebase:** `public-medfriend` is owned only by schulichmedfriend@gmail.com, part of the Council's own `schulichmed` account. No ownership move. Noor sets the deny-writes rules on the MedFriend day, signed in as that account.
- **Private MedFriend repo:** stays under `schulichmed`. On the MedFriend day `schulichmed/preclerkship` is renamed `schulichmed/medfriend` (name confirmed by Noor) and made private, which frees the old name for the notice.
- **Backups and renewals** workflows are on `main` (PR #37).

**WordPress export: not needed before tonight's switch.** This year's clubs and execs are already loaded from the exec sheet, accounts are made at first sign-in, and no roles come from the old site. The old records only have to be in the admin archive before WordPress is deleted on January 21. No export exists yet, so take it tonight right after the forms are off (step 3 below has the exact clicks). The builder writes the importer (Task 19); Noor runs it.

## Tonight in detail

### Step 2. Merge `build` into `main` and point production at it (Noor)
1. Merge #38, #43 and #44 into `build` (and anything else that should go live), then check that CI and Deploy on `build` are green.
2. GitHub, schulichmed/uwomeds, **Pull requests, New pull request**: base `main`, compare `build`. Title "Switch-over: build into main". Merge it with **Create a merge commit**. This is the one human merge.
3. **Actions** tab: wait for CI and then Deploy on `main` to finish green.
4. Cloudflare (hippoit@uwo.ca), **Workers & Pages, uwomeds, Settings, Builds & deployments, Production branch**: change `build` to `main`. Save. Open https://uwomeds.pages.dev and check it shows the new site.
5. Supabase, project uwomeds, **Authentication, URL Configuration**:
   - **Site URL**: `https://uwomeds.com`
   - **Redirect URLs**: add `https://uwomeds.com/**` and `https://www.uwomeds.com/**`. Keep `https://beta.uwomeds.com/**` until the rollback window ends.
6. Cloudflare, **Turnstile**, the uwomeds widget: check `uwomeds.com` is in its hostnames.

The custom domains are added in step 4, after WordPress is closed, because adding them changes DNS at once. Production is built from `main` only after the production branch changes, so run Deploy on `main` once more after that (checklist line 3).

### Step 3. Close WordPress to new data (Noor)
1. Sign in to uwomeds.com/wp-admin.
2. **Settings, General**: untick **Anyone can register**. Save.
3. **WPForms, All Forms**: for the room booking (#3394), contact (#3101) and club event (#3413) forms, open each, **Settings, General**, and turn the form off (or move each form page to Draft under **Pages**).
4. Keep every file and the database. They are the rollback.
5. **Export the WordPress database.** Keep the file on your own computer only. Never in git, a drive shared with others, or chat.
   1. Find the database name: Bluehost, **Websites**, uwomeds.com, **Settings**, **Advanced**, **cPanel**. In cPanel, **File Manager**, `public_html`, right-click `wp-config.php`, **View**, and read the `DB_NAME` line. (Ignore any database starting `staging_`.)
   2. cPanel, **phpMyAdmin**. Click that database in the left list. Its tables start with `krr_`.
   3. **Export** tab, **Quick**, format **SQL**, **Export**. A `.sql` file downloads.
   4. Open the file's folder and check its size is not tiny (several MB is normal). Rename it `uwomeds-wordpress-2026-12-22.sql`.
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
- [ ] Open /room-booking/ signed in. (Confirming a booking and the calendar feed come with Task 11, being built now.)
- [ ] Send the contact form to yourself.
- [ ] Old addresses: `/home/`, `/register/`, `/council-2/`, `/clubs_directory/`, `/clubs_directory/chess-club/` land on the right page.
- [ ] Signed out, uwomeds.com/medfriend/ shows the MedFriend landing page with no questions; a deep link sends you to sign in.
- [ ] Signed in, MedFriend opens and a question saves progress. (Its Anki decks still come from the old address until the MedFriend move.)
- [ ] Your test email from another address reaches the `uwomedsc` mailbox.
- [ ] Google shows nothing odd: https://uwomeds.com answers without an `X-Robots-Tag` header (https://beta.uwomeds.com has `noindex`).

If a line fails and can't be fixed tonight, go to **Rollback**.

### Step 6. MedFriend
Not tonight. See "The MedFriend move" below.

### Step 7. Tell people (Noor)
The exec sheet is already uploaded, so club execs have access at first sign-in. Post in the council chat:

> The new uwomeds.com is live. Sign in with your Western email: you get a code, no password. Club execs can already edit their club. Problems: hippoit@uwo.ca.

Record the switch-over in `docs/log/2026-27.md` (one line, no names).

## After tonight

| Step | When | What | Owner |
|---|---|---|---|
| 8 | Dec 22 to Jan 5 | **Rollback window.** Watch sign-ins, bookings and MedFriend. If something breaks and can't be fixed the same day, follow Rollback | Noor and builder |
| 9 | This week | Dated reminders in `renewals.yml`: delete WordPress Jan 21 2027; MedFriend notice repo and Firebase project one school year after the MedFriend move | Builder (PR), Noor merges |
| 10 | By Jan 5 | Change every password in the transition PDF, then delete or archive the PDF | Noor |
| 10a | Dec 22 to Jan 21 | Run the old-site import (Task 19) from the export taken tonight (step 3), and check the admin archive | Builder writes it, Noor runs it |
| 11 | Jan 21 2027 | Once the archive matches your WordPress backup: delete the WordPress files and database at Bluehost, then the backup on your computer. Bluehost hosting stays only for the `uwomedsc` mailbox | Noor |
| 12 | Before Mar 23 2027 | Elementor Pro auto-renew off (the account owner). Confirm CodeGuard isn't billed | Noor |
| 13 | May to early June 2027 | Domain transfer to Cloudflare Registrar (see `docs/runbooks/domain-and-dns.md`), at least 2 weeks before Jul 29 | Noor |
| 14 | Before handover | Someone other than Noor follows `START-HERE.md` to add a club editor, edit a page and restore a backup, without help | Next IT Director |
| 15 | At handover | Delete Noor's `CLAUDE_CODE_OAUTH_TOKEN`; the next IT Director chooses Claude or manual (`using-claude.md`) | Noor |
| 16 | May 2029 | Bluehost hosting lapses: remove its MX, `mail` and DKIM records and drop `a mx include:websitewelcome.com` from SPF | IT Director then |

## The MedFriend move: separate, Monday 2027-01-04

MedFriend is already readable at uwomeds.com/medfriend behind the sign-in from tonight, copied nightly from the public repo. The move itself (the old address becomes a notice, the repo goes private, Firebase stops) happens on its own day, Monday 2027-01-04 (set by Noor), once the decks bucket is set up.

**Before the MedFriend move:**
- **Banner two weeks before.** schulichmed/preclerkship#764 is back to draft: its text still says January 5. Put the new date in `move-notice.js` (`WHEN`), rebuild, then merge at least two weeks ahead (builder, then Noor reviews as `schulichmed`).
- **R2** is already active (it holds the backups). What remains (Noor, before merging the uwomeds PR below): create the bucket `medfriend-decks` (the `MEDFRIEND_DECKS` binding in `wrangler.toml` makes every deploy fail until it exists); add `CLOUDFLARE_API_TOKEN` (R2 Edit only) and `CLOUDFLARE_ACCOUNT_ID` to the MedFriend repo's Actions secrets (for `source.zip`); and make sure the uwomeds repo's own `CLOUDFLARE_API_TOKEN` can also edit R2 (for the decks), or the deck sync warns and skips.
- **Builder** (draft PRs, merged by Noor on the day): in uwomeds, `deploy.yml` checks out `vars.MEDFRIEND_REPO` with `MEDFRIEND_READ_TOKEN`, the default repo in `deploy.yml` and `src/lib/medfriend-report.ts` becomes `schulichmed/medfriend`, decks are synced to R2 by `scripts/sync-medfriend-decks.mjs` (read through the `MEDFRIEND_DECKS` binding) and deck links point at `/medfriend/`; in MedFriend, its links to its own repo (`tools/build_hub.py`, `tools/report-worker/`, the pages that name it) say `medfriend`.

**On the MedFriend day** (Noor, unless marked builder). Keep this order.

1. **Save the current Firestore rules.** Firebase console, project `public-medfriend`, **Firestore Database, Rules**: copy the text into a file on your computer. It is the MedFriend rollback.
2. **Merge schulichmed/preclerkship#760** (source download, licence, content notice). It is a draft: click **Ready for review**, approve as `schulichmed`, merge.
3. **Rename the repo and make it private.** GitHub, signed in as `schulichmed`, schulichmed/preclerkship, **Settings, General, Repository name**: `medfriend`, **Rename**. Then **Danger Zone, Change visibility, Private**. History, issues and PRs come along. The github.io copy stops at this moment. GitHub redirects the old name to the new one until a new repo takes the old name in step 5; that is intended, so the old address shows the notice instead.
4. **Let the site read it.** As `schulichmed`: **Settings, Developer settings, Fine-grained tokens, Generate**, repository access only `schulichmed/medfriend`, permission **Contents: Read**, expiry 1 year. In schulichmed/uwomeds, **Settings, Secrets and variables, Actions**:
   - Secret `MEDFRIEND_READ_TOKEN` = that token.
   - Variable `MEDFRIEND_REPO` = `schulichmed/medfriend`.
   - Merge the two draft PRs that change the repo name in code: the MedFriend one (in `schulichmed/medfriend`, after the rename) and the uwomeds one into `build`. Then merge `build` into `main` for the live site.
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
7. **R2 decks** (needs the `medfriend-decks` bucket and the builder work above). Check that the Deploy run on `main` uploaded the decks (its log lists them), then sign in and download one deck from uwomeds.com/medfriend/.
8. **Retire the old Workers.** Cloudflare, the personal `schulichmed` account, **Workers & Pages**: delete `preclerkship-report` and `preclerkship-presence`.
9. **Access.** In `schulichmed/medfriend`, **Settings, Collaborators**: give the MedFriend maintainers Write. They get nothing on schulichmed/uwomeds.

## Rollback

**The site (minutes).** Use if step 5 fails, or anything serious in the two weeks after.
1. Cloudflare, **Workers & Pages, uwomeds, Custom domains**: remove `uwomeds.com` and `www.uwomeds.com`.
2. Cloudflare, uwomeds.com, **DNS, Records**: `A @ 50.87.140.26` and `CNAME www uwomeds.com`, both **DNS only** (grey). Turn off the www Redirect Rule.
3. WordPress: tick **Anyone can register** again and turn the three forms back on.
4. Supabase **Site URL** back to `https://beta.uwomeds.com`.
5. Anything people sent on the new site meanwhile stays in Supabase; re-enter it by hand. `main` can stay merged: the beta keeps running from it.

**MedFriend (only after the MedFriend move).**
1. Firestore rules: paste back the text saved in the move's step 1 and Publish.
2. Delete the notice repo: schulichmed/preclerkship, **Settings, Danger Zone, Delete**.
3. Rename `schulichmed/medfriend` back to `preclerkship`, make it public, then **Settings, Pages**: deploy from `main`, root.
4. Variable `MEDFRIEND_REPO` back to `schulichmed/preclerkship`.

## With Claude
Claude can check each blocker against GitHub and public web requests, open the builder PRs, and watch the smoke test. It never signs in to Cloudflare, Supabase, Firebase, Bluehost or GitHub settings, never merges `build` into `main`, and never runs a step above for Noor.
