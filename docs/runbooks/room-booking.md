# Room booking

Room booking requests go to Western's **Facilities Assistance** for the campus (London, Windsor or both), never to the IT Director.

## How it works
1. A student fills in the form at `/room-booking/`.
2. Facilities Assistance for that campus gets an email with only a link to the request. The student gets a copy of their request.
3. Facilities Assistance books the room in Outlook as before, then confirms or declines on the site, which emails the student.
4. A confirmed booking the student asked to list goes on the events calendar.

Reschedule and cancellation requests give the original booking's date (and, optionally, its time and room), so Facilities Assistance can find it even when someone else made it or the title changed. Students see their own requests under **My bookings** on the form, and can take a listed booking off the calendar there.

(The form is plan Task 10; the confirm step is Task 11.)

## Manual
- **Who gets the emails:** the IT Director sets the addresses on `/admin/recipients/`. If a campus list is empty, requests are saved but nobody is emailed, and admins see a red warning.
- **A student says they got no email:** check their spam folder, then check the request exists on the admin bookings page.
- **Records:** only admins can see bookings. The site keeps them for a year after the event; booking admins save older ones from `/admin/export/` before the yearly cleanup ([annual handover](annual-handover.md)).

## With Claude
Claude never reads booking data. It can help change the form's wording as a pull request.
