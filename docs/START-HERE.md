# Start here

This is the handbook for uwomeds.com, the Schulich Hippocratic Council website. It's written for the next IT Director, who may not be a programmer.

## What the site is
- Council pages, the club directory and club pages, room booking requests, the contact form, and MedFriend (the study tool, at uwomeds.com/medfriend).
- Students sign in with their Western email (meds.uwo.ca or uwo.ca). There are no passwords: the site emails a 6-digit code.
- It costs nothing to run until mid-2027, then about $15 a year for the domain. See [costs and renewals](overview/costs-and-renewals.md).

## Your first week
1. Read [the annual handover](runbooks/annual-handover.md) with the outgoing IT Director, and move every account in [accounts](overview/accounts.md) to you.
2. Check who has each role on `/admin/people/`. [People and roles](contacts/people-and-roles.md) shows who manages each part of the site.
3. Upload this year's club exec spreadsheet: [onboard club execs](runbooks/onboard-club-execs.md).
4. Read [the stack, service by service](overview/stack.md): what each service is for and what you do with it at handover.
5. Skim [how the site fits together](overview/architecture.md).

## When something goes wrong
| Problem | Runbook |
|---|---|
| Someone can't sign in | [login problems](runbooks/login-problems.md) |
| A room booking question | [room booking](runbooks/room-booking.md) |
| The database needs restoring | [restore a backup](runbooks/restore-a-backup.md) |
| Domain, email records, DNS | [domain and DNS](runbooks/domain-and-dns.md) |
| Someone asks to correct or delete their data | [privacy requests](runbooks/privacy-requests.md) |
| MedFriend | [MedFriend](runbooks/medfriend.md) |
| A club starts, renames or stops | [add or remove a club](runbooks/add-or-remove-a-club.md) |

## Where things are
- **Code:** this repository. `build` is the working branch; `main` is the live site once the switch-over is done.
- **Decisions:** [decision log](log/decisions/2026-10-25-wayfinder-map.md) and the [2026-27 log](log/2026-27.md).
- **People:** [who manages what, site roles and role emails](contacts/people-and-roles.md). Personal details never go in this repository.
- **The old WordPress site:** [archive notes](archive/wordpress-era.md).

## Claude is optional
Claude (an AI assistant) helped build the site and can draft fixes as pull requests that a person reviews and merges. Hippo doesn't pay for it. Every runbook has a **Manual** section that works without it.
