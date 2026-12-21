/** Page editing on the site (plan Task 16). Seed: editor@meds.uwo.ca is a page editor, and
 *  "Fake Edit Page" exists only for this file, so the read-only content tests are unaffected. */
import { expect, test } from '@playwright/test';
import { signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test('an editor edits a page, sees History, and restores the old text', async ({ page }) => {
  await signInAs(page, 'editor@meds.uwo.ca');
  await page.goto('/fake-edit-page/');
  await page.getByRole('link', { name: 'Edit this page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit Fake Edit Page');
  await page.getByLabel('Text', { exact: true }).fill('## New heading\nNew fake text.');
  await expect(page.locator('#preview')).toContainText('New fake text.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Saved');

  await page.goto('/fake-edit-page/');
  await expect(page.getByText('New fake text.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'New heading' })).toBeVisible();

  await page.goto('/edit/page/fake-edit-page/');
  const history = page.locator('.history > li');
  await expect(history).toHaveCount(2);
  await history.nth(1).getByRole('button', { name: /^Restore/ }).click();
  await expect(page.getByRole('status')).toContainText('Restored');
  await expect(page.locator('.history > li')).toHaveCount(3);
  await page.goto('/fake-edit-page/');
  await expect(page.getByText('Original fake text.')).toBeVisible();
});

test('an editor adds a document and deletes it with the typed confirmation', async ({ page }) => {
  await signInAs(page, 'editor@meds.uwo.ca');
  await page.goto('/edit/document/');
  await page.getByLabel('Title').fill('Fake Minutes');
  await page.getByLabel('Link').fill('https://example.com/fake-minutes.pdf');
  await page.getByRole('button', { name: 'Add document' }).click();
  await expect(page.getByRole('status')).toContainText('Added');

  await page.goto('/documents/');
  await expect(page.getByRole('link', { name: 'Fake Minutes' })).toHaveAttribute('href', 'https://example.com/fake-minutes.pdf');

  await page.goto('/edit/document/');
  await page.getByRole('link', { name: 'Fake Minutes' }).click();
  await page.getByRole('button', { name: 'Delete Fake Minutes' }).click();
  await expect(page.getByRole('alert')).toContainText('Type delete to confirm');
  await page.getByLabel('Type delete to confirm').fill('delete');
  await page.getByRole('button', { name: 'Delete Fake Minutes' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await page.goto('/documents/');
  await expect(page.getByRole('link', { name: 'Fake Minutes' })).toHaveCount(0);
});

test("an editor can't add or delete menu pages", async ({ page, baseURL }) => {
  await signInAs(page, 'editor@meds.uwo.ca');
  await page.goto('/edit/page/');
  await expect(page.getByRole('heading', { name: /Add a page/ })).toHaveCount(0);
  await page.goto('/edit/page/fake-edit-page/');
  await expect(page.getByRole('button', { name: /^Delete/ })).toHaveCount(0);

  const res = await page.request.post('/edit/page/', {
    headers: { origin: new URL(baseURL ?? '').origin },
    form: { action: 'add', title: 'Forged Page', body_md: 'x' },
  });
  expect(res.status()).toBe(403);
  expect((await page.request.get('/forged-page/')).status()).toBe(404);
});

test("a student sees no Edit button and can't open the editor", async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/fake-edit-page/');
  await expect(page.getByRole('link', { name: 'Edit this page' })).toHaveCount(0);
  expect((await page.goto('/edit/page/fake-edit-page/'))?.status()).toBe(403);
});
