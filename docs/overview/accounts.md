# Accounts

Every account is owned by the council's role address, **hippoit@uwo.ca**, never a personal account. Passwords and recovery codes go in the council's password manager, never in this repository. At each handover, move ownership and change passwords ([annual handover](../runbooks/annual-handover.md)). What each service does for the site: [the stack](stack.md).

| Account | What it's for | Notes |
|---|---|---|
| GitHub organization `schulichmed` | Code, deploys, scheduled jobs | Repositories `uwomeds` (site) and `medfriend` (MedFriend, private). Actions secrets hold every key the site needs. |
| Cloudflare | Hosting (Pages project `uwomeds`), DNS for uwomeds.com, Turnstile spam protection, R2 for MedFriend decks | The deploy token has no expiry: replace it at each handover. |
| Supabase | Database, sign-in, file storage | Project in Canada Central. Free plan. |
| Cloudflare R2 | Nightly backups | Bucket `uwomeds-backup`, location North America, in the same Cloudflare account as the site. |
| Brevo | Site emails | Free plan, 300 a day. |
| Bluehost | Domain registration until the transfer, the old WordPress site, the `uwomedsc` mailbox | Domain paid to Jul 29 2027; hosting to May 20 2029. |
| Google (`roombooking.schulich@gmail.com`) | The old events calendar | Retire once the site's own calendar is live. |

## One-time settings to keep
- **Brevo:** logs kept 1 month; message previews never stored.
- **Cloudflare Pages:** Functions fail closed (Settings, Functions).
- **Cloudflare R2:** a lifecycle rule on `uwomeds-backup` deleting backups after 30 days.
- **Supabase Auth:** site URL is the live address; email code length 6, expiry 1 hour; custom SMTP through Brevo with sender `noreply@uwomeds.com`.
