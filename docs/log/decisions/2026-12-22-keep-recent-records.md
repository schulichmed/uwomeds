# 2026-12-22: keep recent records, export the rest

Replaces "bookings and imported old records are kept permanently" from the [rebuild map](2026-10-25-wayfinder-map.md).

Each cohort moves on, and the council doesn't need the site to hold previous cohorts' records. The site stays on Supabase's free plan, so it should hold only what the current cohort uses. The VP Finance keeps their own copy of budgets; the budgets page is for tracking, not the financial record.

How long the site keeps each kind of record:

| Records | Kept |
|---|---|
| Club budgets, transition reports, task-board tasks | This academic year and last |
| New club proposals | 2 academic years (the club stays) |
| Room bookings | 1 year after the event |
| Election nominations and platforms | 1 year after the election |
| Election speech recordings | 30 days after voting closes |
| Sign-in accounts | 3 years without signing in; never execs, board helpers, admins or blocked accounts |
| Clubs and their pages, exec rosters, council pages, research opportunities | Always |

How:

- Every admin can download their own areas by academic year on `/admin/export/` (CSV, plus a zip of the uploaded files) and save them to the council's Google Drive.
- Once a year, at handover, the IT Director checks what's due on that page and clears it after the exports are saved. It is never automatic.
- The periods are set in one place, `public.retention_rules()` in the database; changing one is a new migration.
- A daily GitHub Action keeps the free Supabase project from pausing after a quiet week.
