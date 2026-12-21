/** Email recipients (plan Task 8). Runs on its own after the other tests (playwright.config),
 *  because it empties a booking list for a moment. Seed: fake London and Windsor addresses,
 *  with shared.facilities@uwo.ca on both; hippoit@uwo.ca is the IT Director. */
import { expect, test } from '@playwright/test';
import { signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test("students and booking admins can't change the lists", async ({ page, browser }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  expect((await page.goto('/admin/recipients/'))?.status()).toBe(403);

  const admin = await browser.newPage();
  await signInAs(admin, 'booking.admin@meds.uwo.ca');
  expect((await admin.goto('/admin/recipients/'))?.status()).toBe(403);
  await admin.goto('/admin/');
  await expect(admin.getByTestId('recipient-warning')).toHaveCount(0);
  await admin.close();
});

test('the IT Director adds and removes an address', async ({ page }) => {
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/recipients/');
  const contact = page.locator('#contact');
  await expect(contact.getByText('No address on this list')).toBeVisible();
  await contact.getByLabel('Add an address to Contact form').fill('  Fake.Contact@UWO.ca ');
  await contact.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('status')).toHaveText('Address added.');
  await expect(page.locator('#contact').getByText('fake.contact@uwo.ca')).toBeVisible();

  await page.locator('#contact').getByLabel('Add an address to Contact form').fill('fake.contact@uwo.ca');
  await page.locator('#contact').getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('alert')).toContainText('already on that list');

  await page.getByRole('button', { name: 'Remove fake.contact@uwo.ca from Contact form' }).click();
  await expect(page.getByRole('status')).toHaveText('Address removed.');
  await expect(page.locator('#contact').getByText('No address on this list')).toBeVisible();
});

test('an empty booking list shows a red warning on the admin pages', async ({ page, browser }) => {
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/recipients/');
  await expect(page.getByTestId('recipient-warning')).toHaveCount(0);
  await page.getByRole('button', { name: 'Remove windsor.facilities@uwo.ca from Room bookings: Windsor' }).click();
  await page.getByRole('button', { name: 'Remove shared.facilities@uwo.ca from Room bookings: Windsor' }).click();
  await expect(page.locator('#booking_windsor').getByRole('alert')).toContainText('nobody is emailed');
  await page.goto('/admin/');
  await expect(page.getByTestId('recipient-warning')).toContainText('Room bookings: Windsor');

  const admin = await browser.newPage();
  await signInAs(admin, 'booking.admin@meds.uwo.ca');
  await admin.goto('/admin/');
  await expect(admin.getByTestId('recipient-warning')).toContainText('Ask the IT Director');
  await admin.close();

  // Put the seed back.
  await page.goto('/admin/recipients/');
  for (const email of ['windsor.facilities@uwo.ca', 'shared.facilities@uwo.ca']) {
    await page.locator('#booking_windsor').getByLabel('Add an address to Room bookings: Windsor').fill(email);
    await page.locator('#booking_windsor').getByRole('button', { name: 'Add' }).click();
    await expect(page.getByRole('status')).toHaveText('Address added.');
  }
  await expect(page.getByTestId('recipient-warning')).toHaveCount(0);
});
