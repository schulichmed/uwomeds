import { expect, test } from '@playwright/test';

test('the Elections page loads signed out and is in the Council menu', async ({ page }) => {
  const res = await page.goto('/elections/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Elections' })).toBeVisible();
  await expect(page.getByText('No election is running right now.')).toBeVisible();
  await expect(page.locator('header a[href$="/elections/"]').first()).toBeAttached();
});

test('the candidates page loads signed out with nothing published', async ({ page }) => {
  const res = await page.goto('/elections/candidates/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Candidates' })).toBeVisible();
});

test('nominating needs a sign-in', async ({ page }) => {
  await page.goto('/elections/nominate/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Felections%2Fnominate%2F/);
});

test('the elections admin needs the CRO or IT Director', async ({ page }) => {
  await page.goto('/admin/elections/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Fadmin%2Felections%2F/);
});
