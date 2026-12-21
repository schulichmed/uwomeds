# Onboard club execs

Each year the exec spreadsheet decides who can edit each club's page. Execs on it can edit from their first sign-in.

## Manual
1. Get the spreadsheet from the Community Relations Director with these columns, in this order: **Club Name**, **Club Type**, **Campus** (B for both, W for Windsor, L for London), **2026/27 Execs** (one per line in the cell, as "name, email, campus"), **Primary Exec Contact for editing webpage**.
2. Save it as CSV (File, Download, Comma-separated values).
3. Sign in as an admin and open `/admin/clubs/`. Choose the file and **Preview**. Nothing changes yet. Fix any line the preview lists, and check the counts.
4. Choose **Apply**. Only the primary contact can edit each club's page; every exec on the sheet is listed on it. The sheet's club type and campus update each club.
5. Tell execs to sign in at uwomeds.com with the email on the sheet and open their club page.

A template is at `/templates/club-sheet-template.csv` on the site.

## With Claude
Claude can check the CSV for problems (`node scripts/check-roster.mjs file.csv` prints problems without printing names or emails). The admin uploads it; Claude never uploads it.
