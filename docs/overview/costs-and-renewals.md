# Costs and renewals

The site runs on free plans. The only cost after mid-2027 is the domain, about CA$15 a year.

| Function | Before the new site | Cost then | Now | Cost now |
|---|---|---|---|---|
| Hosting | Bluehost WordPress | about $40/yr, prepaid to May 20 2029 | Cloudflare Pages | $0 |
| Domain | Bluehost | $37.60/yr, paid to Jul 29 2027 | Cloudflare Registrar after the transfer (May to early June 2027) | about $15/yr |
| Domain privacy | Bluehost add-on | $23.79/yr | Included with Cloudflare | $0 |
| Page builder | Elementor Pro | $96/yr, renews about Mar 23 2027 | On-site page editing | $0 |
| Sign-in, clubs, forms, bookings | WordPress plugins | $0 | Supabase (free plan) | $0 |
| Site emails | WP Mail SMTP | $0 | Brevo free plan | $0 |
| Backups | Bluehost weekly | $0 | Cloudflare R2 (free 10 GB, shared with MedFriend decks) | $0 |
| MedFriend | GitHub Pages | $0 | uwomeds.com/medfriend, decks on Cloudflare R2 (free 10 GB) | $0 |
| AI assistant | none | $0 | Optional; Hippo doesn't pay for it | $0 |
| **Total** | | **about $197/yr** | | **$0 until mid-2027, then about $15/yr** |

## Dates
The renewal reminders workflow opens a GitHub issue before each date in `docs/overview/renewals.yml` (once that workflow is on `main`).
- **Before Mar 23 2027:** cancel Elementor Pro.
- **May to early June 2027:** transfer the domain to Cloudflare Registrar ([domain and DNS](../runbooks/domain-and-dns.md)).
- **May 20 2029:** Bluehost hosting lapses; remove its mail records.

## If a free limit is reached
Cloudflare Functions allow 100,000 requests a day. A daily check opens an issue above 80,000. Paid Workers cost about CA$84 a year; move to it only if the limit is hit repeatedly, and only with council's OK.
