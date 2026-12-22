# Domain and DNS

## Where things are
- **Domain registration:** Bluehost, paid to Jul 29 2027. Transfer to Cloudflare Registrar in May to early June 2027 (plan Task 21 step 13).
- **DNS (nameservers):** Cloudflare (`jake.ns.cloudflare.com`, `simone.ns.cloudflare.com`) since 2026-12-21, zone `uwomeds.com` in the hippoit@uwo.ca account (plan Task 24). DNSSEC was off at Bluehost. Bluehost's own zone is left untouched as the fallback until the switch-over has settled.
- **Bluehost hosting:** paid to May 20 2029. After the switch-over it is kept only for the `uwomedsc` mailbox.

## Records at Bluehost before the move (read 2026-12-20)
Copy all of these into Cloudflare unchanged, every one **DNS only** (grey cloud), so the old site and the mailbox keep working exactly as before. `@` and `www` become proxied only at the switch-over (Task 21).

| Type | Name | Value |
|---|---|---|
| A | `@` | 50.87.140.26 |
| CNAME | `www` | uwomeds.com |
| A | `mail`, `webmail`, `cpanel`, `webdisk`, `ftp`, `whm`, `autodiscover`, `autoconfig`, `cpcalendars`, `cpcontacts` | 50.87.140.26 (one record each) |
| MX | `@` | mail.uwomeds.com, priority 0 |
| TXT | `@` | `v=spf1 a mx include:websitewelcome.com ~all` |
| TXT | `default._domainkey` | the DKIM key, copied exactly from Bluehost |
| SRV | `_autodiscover._tcp` | copied exactly from Bluehost |

Cloudflare's import found 26 records: the above plus `ssh` and `localhost` A records, and SRV and `path=/` TXT records for `_caldav`, `_caldavs`, `_carddav`, `_carddavs` (cPanel calendar and contacts). All were set to DNS only and checked against Bluehost's answers before the switch.

## Records added after the move
- **beta.uwomeds.com** (2026-12-21): CNAME `beta` to `uwomeds.pages.dev`, created by Cloudflare Pages when the custom domain was added to the `uwomeds` project. Supabase's site URL points here until the switch-over, when it becomes `https://uwomeds.com`.
- **Brevo** (sign-in emails, added 2026-12-21, DNS only): TXT `@` `brevo-code:...`; CNAME `brevo1._domainkey` to `b1.uwomeds-com.dkim.brevo.com`; CNAME `brevo2._domainkey` to `b2.uwomeds-com.dkim.brevo.com`; TXT `_dmarc` `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com`. Brevo asked for no SPF change. If one is ever needed there must be **one** SPF record: extend the existing one, never add a second TXT starting `v=spf1`.

## Manual
- **Change a DNS record:** Cloudflare, uwomeds.com, DNS, Records. Keep mail records **DNS only** (grey cloud). Never add a second SPF record.
- **Domain transfer (May to early June 2027):** at Bluehost, unlock the domain and get the transfer code; in Cloudflare, Domain Registration, Transfer Domains, enter the code and pay about $15. Then turn off Bluehost auto-renew and domain privacy.
- **Bluehost hosting lapse (May 2029):** remove the Bluehost MX, mail and `default._domainkey` records, and drop `a mx include:websitewelcome.com` from SPF.

## With Claude
Claude can check records against this page with public DNS lookups and draft changes to this runbook. It never signs in to Cloudflare or Bluehost.

