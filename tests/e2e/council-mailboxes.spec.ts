/** Council role mailboxes (2026-12-22): each mailbox shows on the council page with a Copy
 *  button, and signing in with one gives that position's admin links, with nothing set by hand. */
import { expect, test } from '@playwright/test';
import { signInAs } from './helpers';

test.setTimeout(180_000);

test("the council page shows each member's mailbox on their card, and lists only the rest below", async ({ page }) => {
  await page.goto('/council/');
  // Seed members (President, VP Internal) plus the Tachycardia producers and SGAAC Senior the
  // 2026-12-22 migration adds claim 3 of the 16 mailboxes, so 13 are listed below.
  const list = page.getByTestId('council-mailboxes');
  await expect(list.getByRole('listitem')).toHaveCount(13);
  await expect(list.getByRole('link', { name: 'hippo.president@uwo.ca' })).toHaveCount(0);
  await expect(list.getByRole('link', { name: 'hippo.tachy@uwo.ca' })).toHaveCount(0);
  await expect(list.getByRole('link', { name: 'hippo.oweek@uwo.ca' })).toBeVisible();
  const president = page.locator('.org-row:not([data-testid="council-mailboxes"]) > .person').filter({ hasText: 'Sample President' });
  await expect(president.getByRole('link', { name: 'hippo.president@uwo.ca' })).toHaveAttribute('href', 'mailto:hippo.president@uwo.ca');
  await expect(president.getByRole('button', { name: 'Copy hippo.president@uwo.ca' })).toBeVisible();
});

test('the President mailbox gets the elections and editing links on sign-in', async ({ page }) => {
  await signInAs(page, 'hippo.president@uwo.ca');
  await page.goto('/admin/');
  await expect(page.locator('header a[href$="/admin/"]').first()).toBeVisible();
  const tiles = page.locator('.tiles');
  await expect(tiles.getByRole('link', { name: 'Elections' })).toBeVisible();
  await expect(tiles.getByRole('link', { name: 'Edit the site' })).toBeVisible();
  await expect(tiles.getByRole('link', { name: 'People' })).toHaveCount(0);
  expect((await page.goto('/admin/elections/'))?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Elections' })).toBeVisible();
  expect((await page.goto('/edit/'))?.status()).toBe(200);
  expect((await page.goto('/admin/people/'))?.status()).toBe(403);
});

test('the IT Director mailbox is full admin but does not run elections', async ({ page }) => {
  await signInAs(page, 'hippo.it@uwo.ca');
  await page.goto('/admin/');
  const tiles = page.locator('.tiles');
  await expect(tiles.getByRole('link', { name: 'People' })).toBeVisible();
  await expect(tiles.getByRole('link', { name: 'Elections' })).toHaveCount(0);
  expect((await page.goto('/admin/elections/'))?.status()).toBe(403);
  expect((await page.goto('/admin/people/'))?.status()).toBe(200);
  const mailboxes = page.getByRole('region', { name: 'Council mailboxes' });
  await expect(mailboxes.getByRole('row').filter({ hasText: 'hippo.president@uwo.ca' })).toContainText('Elections (President or CRO)');
});

test('each mailbox opens only its own areas', async ({ page }) => {
  await signInAs(page, 'hippo.finance@uwo.ca');
  expect((await page.goto('/admin/budgets/'))?.status()).toBe(200);
  expect((await page.goto('/admin/elections/'))?.status()).toBe(403);
  expect((await page.goto('/admin/clubs/'))?.status()).toBe(403);
});

test('a mailbox with no admin roles is a student', async ({ page }) => {
  await signInAs(page, 'hippo.ghl@uwo.ca');
  expect((await page.goto('/admin/'))?.status()).toBe(403);
  await page.goto('/');
  await expect(page.locator('header a[href$="/admin/"]')).toHaveCount(0);
});
