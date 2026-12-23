/**
 * The privacy page and terms of use (plan Task 23), our own wording in the structure the plan
 * sets out. They are council pages (`content_items`, slugs `privacy` and `terms`), so page
 * editors keep them current on the site; this text is the first load and the fallback.
 * DRAFT until council reviews it before the switch-over.
 */
export const POLICY_PAGES = [
  {
    slug: 'privacy',
    title: 'Privacy',
    body: `## The short version
- We collect only what the site needs to run: your email to sign you in, and what you type into a form.
- No advertising and no tracking cookies. We count visits with Cloudflare Web Analytics, which uses no cookies and doesn't identify you. We never sell your information or use it to train AI.
- The database is in Canada. Nightly backups are kept in North America, and some service providers handle data outside Canada (section 5).
- Email [hippoit@uwo.ca](mailto:hippoit@uwo.ca) to see, correct or delete your information.

## 1. Who is responsible
The Schulich Hippocratic Council, through its IT Director, at [hippoit@uwo.ca](mailto:hippoit@uwo.ca). We follow Canada's Personal Information Protection and Electronic Documents Act (PIPEDA) and the laws of Ontario.

## 2. What we collect
- **Your account:** your email address, your role on the site, and when you sign in.
- **What you send us:** the details you type into a form (a room booking request, a contact message, a problem report, a club page).
- **Club pages:** what club execs publish about their club, and each exec's name and Western email, which the council lists from its exec sheet. An exec can hide their email on the club's edit page.
- **MedFriend:** your saved progress, if you are signed in, and any report you send about a question.
- **Automatically:** the sign-in session cookie, short-lived server logs, and visit counts: which page was opened, when, the kind of browser and device, and roughly which country. The counts use no cookies and keep no internet address. No tracking or advertising cookies.

## 3. Why we collect it
Only to run the site: to sign you in, handle your requests, and show club and council information. Visit counts show us, in total, which pages and MedFriend courses students use. **No advertising, no tracking across other sites, no sale of your information, and it is never used to train AI.**

## 4. Who can see it
- You.
- The people who handle each form: for example, Western's Facilities Assistance for room bookings, and council members for contact messages.
- The site's administrators (the IT Director).
- Everyone, for club pages and council pages.

## 5. Service providers and where they store data
- **Supabase:** the database and sign-in (Canada).
- **Cloudflare R2:** nightly encrypted backups, kept 30 days (North America).
- **Brevo:** sends the site's emails and keeps copies for one month (European Union).
- **Cloudflare:** hosting, spam protection on forms, and Web Analytics, which counts visits without cookies or your internet address (worldwide).
- **GitHub:** problem reports and MedFriend question reports (United States). MedFriend reports never include your name or email.
- **Google:** fonts and YouTube videos on some MedFriend pages, which see your internet address when they load.
- **Instagram (Meta):** when you open the home page, which shows the council's recent Instagram posts, or a club page that shows the club's.

Some of these providers process data outside Canada, where it is subject to the laws of that country.

## 6. How we protect it
The site uses HTTPS only, stores no passwords (you sign in with a code sent to your email), sends strict security headers, and keeps encrypted backups.

## 7. How long we keep it
- The site keeps records only while the current students use them: club budgets, transition reports and task boards for this school year and last; new club proposals for two school years; room bookings for a year after the event; election nominations for a year after the election and speech recordings for 30 days after voting.
- Accounts that haven't signed in for three years are deleted, unless they belong to a club exec or a council admin.
- Before older records are cleared, the council saves a copy to its own Google Drive.
- Contact messages are emailed to the council and not stored on the site.
- Email copies at Brevo are kept for one month.
- Backups are kept for 30 days.

## 8. Your rights
You can ask to see, correct or delete your information by emailing [hippoit@uwo.ca](mailto:hippoit@uwo.ca). Deleting your account removes your account and its live data; past room bookings stay in the council's records until they are cleared. You can also complain to the [Office of the Privacy Commissioner of Canada](https://www.priv.gc.ca/).

## 9. Information about other people
If you enter details about someone else (club execs listing their team, or a booking naming a speaker), make sure they are fine with it.

## 10. Changes
When this page changes, the date at the top changes.`,
  },
  {
    slug: 'terms',
    title: 'Terms of use',
    body: `## The short version
- This site is run by the Schulich Hippocratic Council, a student government, not by Western University or the Schulich School of Medicine & Dentistry.
- Sign in with your own email. One person per account.
- A room booking request isn't a booking until it is confirmed.
- Club execs are responsible for their club page.
- The site is provided as is. These terms are governed by the laws of Ontario.

## Who may sign in
Anyone with a meds.uwo.ca or uwo.ca email address, and outside emails the council has approved. Each account is for one person. Don't share your sign-in code.

## Room bookings
Sending a booking request doesn't reserve the room. A booking is confirmed only when Western's Facilities Assistance confirms it. Official curriculum always takes priority over other events.

## Club pages
Club execs are responsible for what they post. It must be accurate, lawful, and theirs to share.

## Using the site fairly
Don't misuse the forms or reports, send spam, or try to get around the site's security. Accounts can be blocked for misuse.

## No warranty
The site is provided as is. The council isn't responsible for anything missed, lost or delayed because of the site.

## MedFriend
MedFriend is made by students. It is **not** official Schulich curriculum and **not** medical advice. It can be wrong or out of date, so check it against your course materials. Never put patient information in a report. The content is for Schulich students only.

## Changes
When these terms change, the date at the top changes.

## Law and contact
These terms are governed by the laws of Ontario. Questions: [hippoit@uwo.ca](mailto:hippoit@uwo.ca).`,
  },
];
