# Onboard club execs

Each club names next year's execs itself, in its transition report on the site. The Community Relations Director (CR) approves them, and the new execs can use the site from their first sign-in. No spreadsheet (Noor, 2026-12-23).

## Each year
1. **Spring:** CR reminds clubs to send their transition report before the deadline (set on `/admin/club-forms/`). An outgoing exec sends it from the club dashboard (`/clubs/<club>/transition/`). It names the **incoming execs** (name, Western email, campus) and the **incoming webpage manager**.
2. **Check:** on `/admin/club-forms/`, open each club's row to read its incoming execs. A club that sent a wrong list can send the report again; the newest one counts.
3. **At the handover:** press **Make these next year's execs** for each club, or **Apply all** once every report is in. That club's exec list becomes its incoming execs, and its webpage manager becomes the only person who edits the club page. Outgoing execs lose access, so don't do it before the handover. Members the execs added to the task board stay.
4. **New clubs:** approving a new club proposal on the same page creates the club with its proposed execs and webpage managers.
5. **During the year:** clubs fix their own exec list on their club's edit page. Nothing goes through CR.
6. Tell execs to sign in at uwomeds.com with the email in the report and open **My club**.

## Without transition reports (fallback)
For clubs that can't send a report, `/admin/clubs/` still takes the old exec spreadsheet (CSV: **Club Name**, **Club Type**, **Campus**, **2026/27 Execs**, **Primary Exec Contact for editing webpage**). Applying it replaces every club's page editor, so the preview warns about clubs whose transition report was already applied. A template is at `/templates/club-sheet-template.csv`.

## With Claude
Claude can check a fallback CSV for problems (`node scripts/check-roster.mjs file.csv` prints problems without printing names or emails). The admin uploads it and applies reports; Claude never does.
