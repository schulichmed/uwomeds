# How the site fits together

## Pieces
- **Astro 5** builds the pages. Most pages are static; pages that need to know who is signed in run on the server (`export const prerender = false`).
- **Cloudflare Pages** hosts the site and runs the server pages (the Pages project `uwomeds`). Functions are set to fail closed.
- **Supabase** (Canada Central) holds the database, sign-in and uploaded files. Row-level security in the database decides who can read or change what; the site never holds the service-role key.
- **Brevo** sends the site's emails from `noreply@uwomeds.com` (sign-in codes go through Supabase using Brevo too).
- **Cloudflare R2** (bucket `uwomeds-backups`, North America) keeps nightly database backups for 30 days. Trade-off accepted 2026-12-22: backups are outside Canada and in the same account as the site.
- **GitHub Actions** checks every change (`ci.yml`), deploys (`deploy.yml`), and runs scheduled jobs (backups, renewal reminders, MedFriend refresh, usage check). Schedules only run from `main`.

## Branches
- `build`: the working branch. Every pull request is tested; merging deploys to the beta site, https://beta.uwomeds.com.
- `redesign`: the same features with a fresh look, at https://redesign.uwomeds.pages.dev.
- `main`: the council demo until the switch-over, then the live site.

## MedFriend
MedFriend's source stays in its own repository, `schulichmed/preclerkship`, so its contributors never get access to this one. Each deploy copies it into `/medfriend/`, adds the site bar, and puts it behind sign-in (`src/worker.ts`). Study progress is saved to the student's account.

## Database
Migrations are in `supabase/migrations/`, applied in number order by the deploy. Database tests are in `supabase/tests/` (pgTAP). Seed data in `supabase/seed.sql` is fake.

## Where the rules live
- `CLAUDE.md`: the constraints every change follows.
- `src/lib/security-headers.ts`: security headers for every page.
- `docs/planning/`: the plan and spec (public copy).
