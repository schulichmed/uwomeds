/** Room booking form (plan Task 10). Seed: london.facilities@uwo.ca and shared.facilities@uwo.ca
 *  on the London list, windsor.facilities@uwo.ca and shared.facilities@uwo.ca on Windsor's.
 *  Runs before admin-recipients.spec.ts (playwright.config), which edits those lists. */
import { expect, test, type Page } from '@playwright/test';
import { fresh, signInAs } from './helpers';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const STAFF_SUBJECT = '[Room booking] New request';

interface Found { count: number; texts: string[] }

/** Messages to `to` whose subject contains `subject`, newest first, with their text. */
async function mails(to: string, subject: string): Promise<Found> {
  const q = `to:"${to}" subject:"${subject}"`;
  const list = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(q)}`)).json()) as { messages?: { ID: string }[]; messages_count?: number };
  const texts: string[] = [];
  for (const m of list.messages ?? []) texts.push(((await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string }).Text);
  return { count: list.messages_count ?? 0, texts };
}

/** Staff emails to `to` about one booking: they link to /admin/bookings/<id>/, so other tests'
 *  requests to the same shared address, sent in parallel, are not counted. */
async function aboutBooking(to: string, id: string): Promise<Found> {
  const q = `to:"${to}" subject:"${STAFF_SUBJECT}" "${id}"`;
  const list = (await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(q)}`)).json()) as { messages?: { ID: string }[] };
  const texts: string[] = [];
  for (const m of list.messages ?? []) texts.push(((await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string }).Text);
  const mine = texts.filter((t) => t.includes(`/admin/bookings/${id}/`));
  return { count: mine.length, texts: mine };
}

async function waitForBooking(to: string, id: string): Promise<Found> {
  for (let i = 0; i < 40; i++) {
    const found = await aboutBooking(to, id);
    if (found.count >= 1) return found;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`expected an email to ${to} about booking ${id}`);
}

async function waitFor(to: string, subject: string, count: number): Promise<Found> {
  for (let i = 0; i < 40; i++) {
    const found = await mails(to, subject);
    if (found.count >= count) return found;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`expected ${count} email(s) to ${to} about "${subject}"`);
}

async function fillBasics(page: Page, title: string) {
  await page.getByLabel('Your name').fill('Sample Student');
  await page.getByLabel('Event title', { exact: true }).fill(title);
  await page.getByLabel('Start date and time').fill('2027-03-14T10:00');
  await page.getByLabel('End date and time').fill('2027-03-14T11:00');
  await page.getByLabel('Year 1').check();
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test('signed out, the booking form asks you to sign in', async ({ page }) => {
  await page.goto('/room-booking/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Froom-booking%2F/);
});

test('a London booking emails Facilities Assistance a link and the student their details', async ({ page }) => {
  const title = `Fake London talk ${Date.now()}`;
  const londonBefore = (await mails('london.facilities@uwo.ca', STAFF_SUBJECT)).count;
  const windsorBefore = (await mails('windsor.facilities@uwo.ca', STAFF_SUBJECT)).count;
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/room-booking/');

  // The server checks the form and keeps what was typed.
  await page.getByLabel('Event title', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter your name');
  await expect(page.getByLabel('Event title', { exact: true })).toHaveValue(title);

  await fillBasics(page, title);
  await page.getByLabel('London room', { exact: true }).fill('MSB 146');
  await page.getByLabel('Expected number of attendees in London').fill('40');
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page).toHaveURL(/\/room-booking\/thanks\/\?id=/);
  await expect(page.getByText(title)).toBeVisible();

  const staff = await waitFor('london.facilities@uwo.ca', STAFF_SUBJECT, londonBefore + 1);
  expect(staff.count).toBe(londonBefore + 1);
  expect(staff.texts[0]).toContain('/admin/bookings/');
  expect(staff.texts[0]).toContain(title);
  expect(staff.texts[0]).toContain('Approve: ');
  expect((await mails('windsor.facilities@uwo.ca', STAFF_SUBJECT)).count).toBe(windsorBefore);

  const mine = await waitFor('student1@meds.uwo.ca', 'We received your room booking request', 1);
  expect(mine.texts.some((t) => t.includes(title))).toBe(true);

  await page.goto('/room-booking/');
  await expect(page.getByRole('table')).toContainText(title);
});

test('a both-campus reschedule emails each address once', async ({ page }) => {
  const student = fresh();
  const title = `Fake moved talk ${Date.now()}`;
  await signInAs(page, student);
  await page.goto('/room-booking/');
  await page.getByLabel('Reschedule', { exact: true }).check();
  await fillBasics(page, title);
  await page.getByLabel('Both', { exact: true }).check();
  await page.getByLabel('London room', { exact: true }).fill('MSB 146');
  await page.getByLabel('Windsor room', { exact: true }).selectOption('MEB 1115 (holds 47)');
  await page.getByLabel('Expected number of attendees in London').fill('30');
  await page.getByLabel('Expected number of attendees in Windsor').fill('20');

  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter the date of the original booking');
  await page.getByLabel('Original booking date').fill('2027-03-07');
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page).toHaveURL(/\/room-booking\/thanks\/\?id=/);
  const id = new URL(page.url()).searchParams.get('id')!;
  expect(id).toMatch(/^[0-9a-f-]{36}$/);

  // Each address gets exactly one email about this booking, the shared one included.
  const shared = await waitForBooking('shared.facilities@uwo.ca', id);
  expect(shared.texts[0]).toContain(title);
  await waitForBooking('london.facilities@uwo.ca', id);
  await waitForBooking('windsor.facilities@uwo.ca', id);
  await new Promise((r) => setTimeout(r, 1000));
  for (const to of ['shared.facilities@uwo.ca', 'london.facilities@uwo.ca', 'windsor.facilities@uwo.ca']) {
    expect((await aboutBooking(to, id)).count, to).toBe(1);
  }

  const mine = await waitFor(student, 'We received your room booking request', 1);
  expect(mine.texts[0]).toContain('Original booking date: 2027-03-07');
});
