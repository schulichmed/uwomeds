/** The guides (2026-12-22): /help/ is public; /guide/ is signed-in only and shows only the
 *  sections for the signed-in person's roles, as the admin home does with its tiles. */
import { expect, test } from '@playwright/test';
import { signInAs } from './helpers';

test.setTimeout(180_000);

test('the student guide loads signed out and is linked from the footer', async ({ page }) => {
  expect((await page.goto('/help/'))?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Booking a room' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Request for Research Participants Form' })).toHaveAttribute('href', '/research/submit/');
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'Help' }).click();
  await expect(page).toHaveURL(/\/help\/$/);
});

test('the council guide needs a sign-in', async ({ page }) => {
  await page.goto('/guide/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Fguide%2F/);
});

test('the finance mailbox sees the finance section and not elections', async ({ page }) => {
  await signInAs(page, 'hippo.finance@uwo.ca');
  await page.goto('/admin/');
  await page.locator('.admin-nav').getByRole('link', { name: 'Guide' }).click();
  await expect(page).toHaveURL(/\/guide\/$/);
  await expect(page.getByTestId('guide-signin')).toContainText('up to 2 minutes');
  await expect(page.getByTestId('guide-budgets')).toBeVisible();
  await expect(page.getByTestId('guide-records')).toBeVisible();
  await expect(page.getByTestId('guide-elections')).toHaveCount(0);
  await expect(page.getByTestId('guide-it')).toHaveCount(0);
  await expect(page.getByTestId('guide-pages')).toHaveCount(0);
  await expect(page.getByTestId('guide-community')).toHaveCount(0);
  await expect(page.locator('header').getByRole('link', { name: 'Guide' })).toBeVisible();
});

test('a tour opens the real page and the cursor moves on as you use it', async ({ page }) => {
  await signInAs(page, 'hippo.finance@uwo.ca');
  await page.goto('/admin/');
  await page.getByTestId('admin-tours').locator('summary').click();
  await page.getByRole('link', { name: 'Decide on a club budget' }).click();
  await expect(page).toHaveURL(/\/admin\/budgets\/$/);
  const bar = page.getByRole('region', { name: 'Guide tour' });
  await expect(bar).toContainText('step 1 of 5');
  await expect(page.locator('#gc .tip')).toHaveText('Pick the academic year');
  await expect(page.locator('#year')).toHaveClass(/gt-target/);
  // The step is kept across pages.
  await page.reload();
  await expect(bar).toContainText('step 1 of 5');
  await bar.getByRole('button', { name: 'Next' }).click();
  await expect(bar).toContainText('step 2 of 5');
  // The Guide toggle hides the cursor; End stops the tour.
  await bar.getByRole('button', { name: /Guide/ }).click();
  await expect(page.locator('#gc')).not.toHaveClass(/\bon\b/);
  await bar.getByRole('button', { name: 'End tour' }).click();
  await expect(bar).toHaveCount(0);
});

test('the President mailbox sees elections and page editing, not finance', async ({ page }) => {
  await signInAs(page, 'hippo.president@uwo.ca');
  await page.goto('/guide/');
  await expect(page.getByTestId('guide-elections')).toBeVisible();
  await expect(page.getByTestId('guide-pages')).toBeVisible();
  await expect(page.getByTestId('guide-budgets')).toHaveCount(0);
  await expect(page.getByTestId('guide-it')).toHaveCount(0);
});

test('a club primary contact sees their club section and no admin sections', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/guide/');
  const clubs = page.getByTestId('guide-clubs');
  await expect(clubs).toBeVisible();
  await expect(clubs.getByRole('link', { name: 'Fake Surgery Club' }).first()).toBeVisible();
  await expect(clubs).toContainText("You're the primary contact");
  await expect(page.locator('.guide-role')).toHaveCount(1);
});

test('the VP Finance gets the tour of their role by itself after signing in, once', async ({ page }) => {
  // Browser tests skip the automatic tour unless they ask for it.
  await page.addInitScript(() => localStorage.setItem('hippo-tour-auto', '1'));
  await signInAs(page, 'hippo.finance@uwo.ca');
  await page.goto('/admin/');
  const bar = page.getByRole('region', { name: 'Guide tour' });
  await expect(bar).toContainText('VP Finance');
  await expect(page.locator('#gc .tip')).toContainText('Welcome');
  await expect(bar.getByRole('button', { name: 'Dismiss' })).toBeVisible();
  await bar.getByRole('button', { name: 'Start the tour' }).click();
  await expect(page.locator('#gc .tip')).toContainText('Club budgets');
  await bar.getByRole('button', { name: 'End tour' }).click();
  await page.reload();
  await expect(bar).toHaveCount(0);
  // It can be replayed from the Guide.
  await page.goto('/guide/');
  await page.getByTestId('role-tour').click();
  await expect(page).toHaveURL(/\/admin\/$/);
  await expect(bar).toContainText('VP Finance');
});

test('a club exec is shown how to add a task on the task board', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/guide/');
  await page.getByRole('link', { name: 'Add a task and give it to someone' }).click();
  await expect(page).toHaveURL(/\/clubs\/mine\/$/);
  const tip = page.locator('#gc .tip');
  await expect(tip).toHaveText('Open your club dashboard');
  await page.locator('a.button', { hasText: 'Dashboard' }).first().click();
  await expect(tip).toHaveText('Open Add a task');
  await page.locator('#add summary').click();
  await expect(tip).toHaveText('Type what needs doing');
});
