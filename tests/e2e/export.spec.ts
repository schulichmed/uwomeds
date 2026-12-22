/** Exports and the yearly cleanup (2026-12-22). Seed accounts are fake. Nothing here clears
 *  records: the seed has nothing past its keep period. */
import { expect, test } from '@playwright/test';
import { fresh, signInAs } from './helpers';

test.setTimeout(180_000);

test('the IT Director exports a year and sees what is due to be cleared', async ({ page }) => {
  await signInAs(page, 'hippoit@uwo.ca');
  await page.goto('/admin/');
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Export' }).click();
  await expect(page.getByRole('heading', { name: 'Export', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Club budgets' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Room bookings' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Download files/ })).toBeVisible();
  await expect(page.getByTestId('nothing-due').or(page.getByTestId('due'))).toBeVisible();

  const csv = await page.request.get('/admin/export/download/?set=bookings');
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-type']).toContain('text/csv');
  const files = await page.request.get('/admin/export/download/?set=transition-docs');
  expect(await files.json()).toMatchObject({ files: [] });
});

test('the VP Finance sees only budgets and no cleanup', async ({ page }) => {
  await signInAs(page, 'finance@meds.uwo.ca');
  await page.goto('/admin/export/');
  await expect(page.getByRole('heading', { name: 'Club budgets' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Room bookings' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear these records' })).toHaveCount(0);
  expect((await page.request.get('/admin/export/download/?set=bookings')).status()).toBe(403);
});

test('a student can export nothing', async ({ page }) => {
  await signInAs(page, fresh());
  expect((await page.goto('/admin/export/'))?.status()).toBe(403);
  expect((await page.request.get('/admin/export/download/?set=budgets')).status()).toBe(403);
});
