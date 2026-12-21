/** People admin (plan Task 14). Runs last (playwright.config) because it changes and removes
 *  seed accounts. hippoit@uwo.ca is the IT Director. */
import { expect, test, type Page } from '@playwright/test';
import { fresh, signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const row = (page: Page, email: string) => page.getByRole('row').filter({ hasText: email });

test("a community admin can't open the people page", async ({ page }) => {
  await signInAs(page, 'community@meds.uwo.ca');
  expect((await page.goto('/admin/people/'))?.status()).toBe(403);
});

test('promoting someone gives them that admin area', async ({ page, browser }) => {
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/people/');
  const r = row(page, 'booking.admin@meds.uwo.ca');
  await r.getByLabel('Role for booking.admin@meds.uwo.ca', { exact: true }).selectOption('community_admin');
  await r.getByRole('button', { name: 'Save role for booking.admin@meds.uwo.ca' }).click();
  await expect(page.getByRole('status')).toContainText('Role changed');

  const other = await browser.newPage();
  await signInAs(other, 'booking.admin@meds.uwo.ca');
  expect((await other.goto('/admin/clubs/'))?.status()).toBe(200);
  await other.close();
});

test('a blocked exec loses club editing until unblocked', async ({ page, browser }) => {
  // The roster test ends by clearing the roster, so put student2 back on Fake Peds Club.
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/clubs/');
  await page.getByLabel('Exec spreadsheet (.csv)').setInputFiles({
    name: 'roster.csv', mimeType: 'text/csv',
    buffer: Buffer.from('club,name,email,role\nFake Peds Club,Sample Peds Exec,student2@meds.uwo.ca,President\n'),
  });
  await page.getByRole('button', { name: 'Preview' }).click();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status')).toContainText('Roster applied');

  const exec = await browser.newPage();
  await signInAs(exec, 'student2@meds.uwo.ca');
  expect((await exec.goto('/clubs/fake-peds-club/edit/'))?.status()).toBe(200);

  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/people/?q=student2');
  await page.getByRole('button', { name: 'Block student2@meds.uwo.ca' }).click();
  await expect(page.getByRole('status')).toContainText('Account blocked');
  expect((await exec.goto('/clubs/fake-peds-club/edit/'))?.status()).toBe(403);

  await page.getByRole('button', { name: 'Unblock student2@meds.uwo.ca' }).click();
  await expect(page.getByRole('status')).toContainText('Account unblocked');
  expect((await exec.goto('/clubs/fake-peds-club/edit/'))?.status()).toBe(200);
  await exec.close();
});

test('an approved outside email signs in with its role', async ({ page, browser }) => {
  const outside = fresh('example.com');
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/people/');
  await page.getByLabel('Email', { exact: true }).fill(outside);
  await page.getByLabel('Role', { exact: true }).selectOption('booking_admin');
  await page.getByLabel('Note').fill('Fake outside contact');
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Email saved');

  const other = await browser.newPage();
  await signInAs(other, outside);
  // The admin home is only for admins; a booking admin sees the Bookings area.
  expect((await other.goto('/admin/'))?.status()).toBe(200);
  await expect(other.locator('.tiles').getByRole('link', { name: 'Bookings' })).toBeVisible();
  await other.close();
});

test('removing an account signs them out for good; hippoit@ cannot be removed', async ({ page, browser }) => {
  const leaver = await browser.newPage();
  await signInAs(leaver, 'student1@meds.uwo.ca');

  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/people/');
  await expect(row(page, 'hippoit@uwo.ca').getByText('Remove account')).toHaveCount(0);

  await page.goto('/admin/people/?q=student1');
  const r = row(page, 'student1@meds.uwo.ca');
  await r.getByText('Remove account').first().click();
  await r.getByLabel('Type student1@meds.uwo.ca to confirm').fill('student1@meds.uwo.ca');
  await r.getByRole('button', { name: 'Remove account student1@meds.uwo.ca' }).click();
  await expect(page.getByRole('status')).toContainText('Account removed');

  await leaver.goto('/medfriend/some-page/');
  await expect(leaver).toHaveURL(/\/login\/\?next=/);
  await leaver.close();
});
