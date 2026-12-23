/** Council position pages (2026-12-22): cards on /council/ open /council/<slug>/; empty texts
 *  hide; a position's own mailbox edits its page and no other. */
import { expect, test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.setTimeout(180_000);

/** Screenshots for the pull request, at desktop and phone width (uploaded by CI). */
async function shoot(page: Page, name: string) {
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.screenshot({ path: `test-results/screens/${name}-${tag}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test('a council card opens its position page, with both texts', async ({ page }) => {
  await page.goto('/council/');
  await shoot(page, 'council');
  await page.getByRole('link', { name: /VP Internal.*Sample VP Internal/ }).click();
  await expect(page).toHaveURL(/\/council\/vp-internal\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'VP Internal' })).toBeVisible();
  await expect(page.getByText('Sample VP Internal')).toBeVisible();
  await expect(page.getByRole('link', { name: 'hippo.internal@uwo.ca' })).toHaveAttribute('href', 'mailto:hippo.internal@uwo.ca');
  await expect(page.getByRole('button', { name: 'Copy hippo.internal@uwo.ca' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['What this role does', 'Get involved']);
  await expect(page.getByText('the VP Internal runs council meetings')).toBeVisible();
  await expect(page.getByRole('link', { name: 'calendar', exact: true })).toHaveAttribute('href', /\/calendar\/$/);
  await expect(page.getByRole('link', { name: 'Edit this page' })).toHaveCount(0);
  await shoot(page, 'position-full');
});

test('a page with no text shows just the people and the email', async ({ page }) => {
  await page.goto('/council/oweek/');
  await expect(page.getByRole('heading', { level: 1, name: 'OWeek Coordinators' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'hippo.oweek@uwo.ca' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'calendar', exact: true })).toHaveCount(0);
  await shoot(page, 'position-empty');
  expect((await page.goto('/council/no-such-position/'))?.status()).toBe(404);
});

test('the elections page links to the council positions', async ({ page }) => {
  await page.goto('/elections/');
  await expect(page.getByRole('link', { name: 'Read what each position does before you run' })).toHaveAttribute('href', /\/council\/$/);
});

test('a position mailbox edits its own page, and not another', async ({ page }) => {
  await signInAs(page, 'hippo.ghl@uwo.ca');
  await page.goto('/council/global-health/');
  await page.getByRole('link', { name: 'Edit this page' }).click();
  await expect(page).toHaveURL(/\/council\/global-health\/edit\/$/);

  await page.getByLabel('What this role does').fill('Fake text: Global Health links students with fake partners.');
  await page.getByLabel('Get involved').fill('Fake text: join the fake committee.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Saved');
  await page.getByLabel('What this role does').fill('Fake text: second version.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  // Two earlier versions: the Terms of Reference text the migration loaded, then the first save.
  await expect(page.getByRole('button', { name: /^Restore the version saved/ })).toHaveCount(2);
  await shoot(page, 'position-edit');
  await page.getByRole('button', { name: /^Restore the version saved/ }).first().click();
  await expect(page.getByRole('status')).toContainText('Restored');

  await page.goto('/council/global-health/');
  await expect(page.getByText('Global Health links students with fake partners.')).toBeVisible();
  await expect(page.getByText('join the fake committee')).toBeVisible();

  await page.goto('/council/vp-external/');
  await expect(page.getByRole('link', { name: 'Edit this page' })).toHaveCount(0);
  expect((await page.goto('/council/vp-external/edit/'))?.status()).toBe(403);
});

test('a student cannot edit a position page', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/council/vp-internal/');
  await expect(page.getByRole('link', { name: 'Edit this page' })).toHaveCount(0);
  expect((await page.goto('/council/vp-internal/edit/'))?.status()).toBe(403);
});
