/** Facilities Assistance's decisions and the events calendar (plan Task 11). Fake people and
 *  fake bookings only: fresh student addresses, the seed booking.admin@ and calendar@ accounts. */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { fresh, signInAs } from './helpers';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

async function search(query: string): Promise<string[]> {
  const list = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(query)}`)).json()) as { messages?: { ID: string }[] };
  const texts: string[] = [];
  for (const m of list.messages ?? []) texts.push(((await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string }).Text);
  return texts;
}

async function waitForMail(query: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const found = await search(query);
    if (found.length) return found[0];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email for ${query}`);
}

async function pageAs(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signInAs(page, email);
  return page;
}

/** A booking request from the form, March 2027. */
async function request(page: Page, title: string, opts: { campus?: 'london' | 'both'; listed?: boolean; link?: boolean } = {}) {
  await page.goto('/room-booking/');
  await page.getByLabel('Your name').fill('Sample Student');
  await page.getByLabel('Event title', { exact: true }).fill(title);
  await page.getByLabel('Start date and time').fill('2027-03-18T11:30');
  await page.getByLabel('End date and time').fill('2027-03-18T12:30');
  await page.getByLabel('Year 1').check();
  if (opts.campus === 'both') {
    await page.getByLabel('Both', { exact: true }).check();
    await page.getByLabel('Windsor room', { exact: true }).selectOption('MEB 1115 (holds 47)');
    await page.getByLabel('Expected number of attendees in Windsor').fill('20');
    if (opts.link) await page.getByRole('group', { name: 'Connect the London and Windsor rooms by video?' }).getByLabel('Yes').check();
  }
  await page.getByLabel('London room', { exact: true }).fill('MSB 146');
  await page.getByLabel('Expected number of attendees in London').fill('30');
  if (opts.listed !== false) {
    await page.getByLabel('List this on the student events calendar').check();
    await page.getByLabel('Public calendar description').fill('A fake talk for testing.');
  }
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page).toHaveURL(/\/room-booking\/thanks\/\?id=/);
}

async function open(admin: Page, title: string) {
  await admin.goto('/admin/bookings/?status=all');
  await admin.getByRole('link', { name: title }).click();
  await expect(admin.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(300_000);

test('students cannot open the booking or calendar admin pages', async ({ page }) => {
  await signInAs(page, fresh());
  for (const path of ['/admin/bookings/', '/admin/calendar/']) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(403);
  }
});

test('confirm, decline, both campuses, and the calendar', async ({ browser }) => {
  const student = fresh();
  const stamp = Date.now();
  const listed = `Fake listed talk ${stamp}`;
  const declined = `Fake declined talk ${stamp}`;
  const linked = `Fake linked talk ${stamp}`;
  const studentPage = await pageAs(browser, student);
  await request(studentPage, listed);
  await request(studentPage, declined);
  await request(studentPage, linked, { campus: 'both', link: true });

  const admin = await pageAs(browser, 'booking.admin@meds.uwo.ca');

  // Confirm a listed London booking with the room booked in Outlook.
  await open(admin, listed);
  await admin.getByLabel('Rooms booked').fill('MSB 146 (booked)');
  await admin.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(admin.getByRole('status')).toContainText('Confirmed');
  const confirmed = await waitForMail(`to:"${student}" subject:"Room booking confirmed: ${listed}"`);
  expect(confirmed).toContain('MSB 146 (booked)');

  // Decline with a note.
  await open(admin, declined);
  await admin.getByLabel('Reason for the student (optional)').fill('Curriculum needs the room');
  await admin.getByRole('button', { name: 'Decline' }).click();
  await expect(admin.getByRole('status')).toContainText('Declined');
  expect(await waitForMail(`to:"${student}" subject:"Room booking declined: ${declined}"`)).toContain('Curriculum needs the room');

  // Both campuses, rooms linked by video: each campus confirms; Windsor is copied.
  await open(admin, linked);
  await admin.getByLabel('Rooms booked').fill('MSB 146');
  await admin.getByRole('button', { name: 'Confirm for London' }).click();
  await expect(admin.getByRole('status')).toContainText('Waiting for Windsor');
  expect(await search(`to:"${student}" subject:"Room booking confirmed: ${linked}"`)).toHaveLength(0);
  await admin.getByLabel('Rooms booked').fill('MEB 1115');
  await admin.getByRole('button', { name: 'Confirm for Windsor' }).click();
  await expect(admin.getByRole('status')).toContainText('Confirmed');
  expect(await waitForMail(`cc:"schulichmedicine@uwindsor.ca" subject:"Room booking confirmed: ${linked}"`)).toContain('MSB 146; MEB 1115');

  // The calendar and the feed.
  const anon = await (await browser.newContext()).newPage();
  await anon.goto('/calendar/?month=2027-03');
  await expect(anon.getByRole('group', { name: /^Events in/ })).toContainText(listed);
  await expect(anon.getByRole('group', { name: /^Events in/ })).toContainText(linked);
  await expect(anon.getByRole('group', { name: /^Events in/ })).not.toContainText(declined);
  await anon.goto('/calendar/?month=2027-03&campus=windsor');
  await expect(anon.getByRole('group', { name: /^Events in/ })).toContainText(linked);
  await expect(anon.getByRole('group', { name: /^Events in/ })).not.toContainText(listed);
  const feed = await (await anon.request.get('/calendar.ics')).text();
  expect(feed).toContain(`SUMMARY:${listed}`);
  expect(feed).toContain('DTSTART;TZID=America/Toronto:20270318T113000');
  expect(feed).not.toContain(declined);
  const windsorFeed = await (await anon.request.get('/calendar.ics?campus=windsor')).text();
  expect(windsorFeed).not.toContain(listed);

  // The calendar editor adds an event by hand and renames a booked one.
  const editor = await pageAs(browser, 'calendar@meds.uwo.ca');
  const handmade = `Fake Windsor social ${stamp}`;
  await editor.goto('/admin/calendar/');
  await editor.getByLabel('Title').fill(handmade);
  await editor.getByLabel('Start date and time').fill('2027-03-20T18:00');
  await editor.getByLabel('End date and time').fill('2027-03-20T20:00');
  await editor.getByRole('radio', { name: 'Windsor' }).check();
  await editor.getByRole('button', { name: 'Add event' }).click();
  await expect(editor.getByRole('status')).toContainText('Event added');

  // A weekly online event with a meeting link: one entry per week.
  const weekly = `Fake weekly study hall ${stamp}`;
  await editor.getByLabel('Title').fill(weekly);
  await editor.getByLabel('Start date and time').fill('2027-03-02T18:00');
  await editor.getByLabel('End date and time').fill('2027-03-02T19:00');
  await editor.getByLabel('Repeats').selectOption('weekly');
  await editor.getByLabel('Until').fill('2027-03-23');
  await editor.getByLabel('Meeting link').fill('https://teams.microsoft.com/l/meetup-join/fake123');
  await editor.getByRole('button', { name: 'Add event' }).click();
  await expect(editor.getByRole('status')).toContainText('Repeating event added');
  await anon.goto('/calendar/?month=2027-03&campus=london'); // a URL not loaded yet: the public page is cached for 5 minutes
  const weeklyItems = anon.getByRole('button', { name: new RegExp(weekly) });
  await expect(weeklyItems).toHaveCount(4);
  // An event in the grid opens a card with its details, on phones too.
  await anon.setViewportSize({ width: 390, height: 844 });
  await weeklyItems.first().click();
  const card = anon.getByRole('dialog', { name: weekly });
  await expect(card.getByRole('link', { name: /Join the meeting/ })).toHaveAttribute('href', 'https://teams.microsoft.com/l/meetup-join/fake123');
  await expect(card).toContainText('Repeats weekly until Mar 23, 2027');
  await anon.keyboard.press('Escape');
  await expect(card).toBeHidden();

  await editor.getByRole('link', { name: `Edit ${listed}` }).click();
  await editor.getByLabel('Title').fill(`${listed} (renamed)`);
  await editor.getByRole('button', { name: 'Save event' }).click();
  await expect(editor.getByRole('status')).toContainText('Event saved');

  const after = await (await anon.request.get('/calendar.ics')).text();
  expect(after).toContain(`SUMMARY:${handmade}`);
  expect(after).toContain(`SUMMARY:${listed} (renamed)`);

  // Facilities Assistance cancels the confirmed booking: the event is cancelled in the feed.
  await open(admin, listed);
  await admin.getByRole('button', { name: 'Cancel the booking' }).click();
  await expect(admin.getByRole('status')).toContainText('Booking cancelled');
  await waitForMail(`to:"${student}" subject:"Room booking cancelled: ${listed}"`);
  const cancelled = await (await anon.request.get('/calendar.ics')).text();
  const block = cancelled.split('BEGIN:VEVENT').find((b) => b.includes(`SUMMARY:${listed} (renamed)`)) ?? '';
  expect(block).toContain('STATUS:CANCELLED');
});
