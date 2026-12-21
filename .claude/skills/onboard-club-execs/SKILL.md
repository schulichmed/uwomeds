---
name: onboard-club-execs
description: Check a club exec spreadsheet (CSV) before an admin uploads it on /admin/clubs/. Use when the IT Director or Community Relations Director has this year's exec sheet.
---

# Onboard club execs

1. Ask for the CSV's path on the person's computer. Never commit it, paste it into an issue, or repeat names or emails back.
2. Run `node scripts/check-roster.mjs <path>`. It prints problems by line without names or emails.
3. Explain each problem in plain words (unknown club name, bad campus letter, missing primary contact, email outside meds.uwo.ca or uwo.ca).
4. The admin fixes the sheet, then uploads it on `/admin/clubs/`, previews, and applies. You never upload it.
5. Runbook: `docs/runbooks/onboard-club-execs.md`.
