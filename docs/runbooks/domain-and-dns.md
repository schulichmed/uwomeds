# Domain and DNS

## Where things are
- **Domain registration:** Bluehost, paid to Jul 29 2027. Transfer to Cloudflare Registrar in May to early June 2027 (plan Task 21 step 13).
- **DNS (nameservers):** moving from Bluehost to Cloudflare in December 2026 (plan Task 24). Bluehost's own zone is left untouched as the fallback until the switch-over has settled.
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

These were read from public DNS. Bluehost's DNS page is the full list: compare against it before changing nameservers, and add anything missing here.

## Records added after the move
- **Brevo** (sign-in emails): the records Brevo shows under Senders, Domains. Add them in Cloudflare, DNS only. There must be **one** SPF record: add `include:spf.brevo.com` to the existing one, never a second TXT starting `v=spf1`.
