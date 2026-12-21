# Login problems

## Manual
1. **Wrong address:** only meds.uwo.ca and uwo.ca addresses, plus emails approved on `/admin/people/`, can sign in. Personal emails can't.
2. **No email arrived:** it can take a couple of minutes. Check junk. Western's mail filter sometimes holds it. Try again after a minute (there's a limit on how often a code can be sent).
3. **The link opened but nothing happened:** use the 6-digit code from the same email instead. Western's link scanner opens links before the student does, so the link asks them to press Continue.
4. **"Blocked":** an admin blocked the account on `/admin/people/`. Unblock it there if that was a mistake.
5. **Still stuck:** check Brevo's log (Transactional, Logs) to see whether the email was sent, and Supabase (Authentication, Logs).

## With Claude
Claude can read the site's code to explain an error message, and draft a fix as a pull request. It never signs in as anyone.
