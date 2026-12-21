# 2026-10-25: the rebuild map

The council's private planning record holds the full decision map for the rebuild ("Map: uwomeds.com rebuild and MedFriend"). The decisions that shape this repository:

- Replace WordPress with Astro on Cloudflare Pages and Supabase (Canada), on free plans.
- Sign in with a Western email (meds.uwo.ca or uwo.ca), same access for both, no passwords.
- Row-level security in the database is the authority on who may do what.
- Club execs come from one yearly spreadsheet; being on it gives editing access at first sign-in.
- Room bookings go to Western's Facilities Assistance for the campus; staff notices hold only a link.
- Bookings and imported old records are kept permanently; contact messages are not stored.
- Council pages are edited on the site by page editors, with every save versioned.
- MedFriend moves to uwomeds.com/medfriend behind sign-in; its source stays in its own repository.
- Backups nightly to Backblaze B2 in Toronto, kept 30 days.
- Claude is optional: it drafts pull requests a person merges, never holds the service-role key, never reads booking data, and Hippo doesn't pay for it.
- Carry over what the site does today; no new features without council's say (2026-11-06).
