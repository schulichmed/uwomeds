/** The header's site search (/search/). Needs the local Supabase stack with supabase/seed.sql:
 *  the fake clubs, the fake wellness page and the fake VP Internal position text. */
import { expect, test } from '@playwright/test';

const group = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('region', { name }).getByRole('listitem').getByRole('link');

test('the header search finds pages, clubs and council positions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Search the site' }).click();
  await expect(page).toHaveURL(/\/search\/$/);
  const box = page.getByRole('searchbox', { name: 'Search the site' });
  await expect(box).toBeFocused();

  await box.fill('wellness');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/search\/\?q=wellness$/);
  await expect(page.getByRole('status')).toContainText('results for "wellness"');
  await expect(group(page, 'Pages').first()).toHaveText('Wellness');
  await expect(group(page, 'Clubs')).toContainText(['Fake Wellness Club']);

  await box.fill('president');
  await box.press('Enter');
  await expect(group(page, 'Council').first()).toHaveText('President');
  await group(page, 'Council').first().click();
  await expect(page).toHaveURL(/\/council\/president\/$/);
});

test('search finds live text, elections, and never MedFriend', async ({ page }) => {
  const res = await page.goto('/search/?q=elections');
  expect(res?.headers()['x-robots-tag']).toBe('noindex');
  await expect(group(page, 'Elections').first()).toHaveText('Elections');

  // The position's own text, from content_items.
  await page.goto('/search/?q=runs+council+meetings');
  await expect(group(page, 'Council')).toContainText(['VP Internal']);

  await page.goto('/search/?q=medfriend');
  await expect(page.getByRole('status')).toHaveText('No results for "medfriend".');
  await expect(page.locator('main a[href*="medfriend"]')).toHaveCount(0);
});
