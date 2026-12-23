/** Privacy page and terms (plan Task 23). */
import { expect, test } from '@playwright/test';

test('the privacy page covers the required sections', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
  await expect(page.getByText(/^Last updated:/)).toBeVisible();
  for (const h of ['The short version', '1. Who is responsible', '5. Service providers and where they store data', '8. Information about other people', '9. Changes']) {
    await expect(page.getByRole('heading', { level: 2, name: h })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'hippoit@uwo.ca' }).first()).toHaveAttribute('href', 'mailto:hippoit@uwo.ca');
});

test('the terms cover bookings and MedFriend', async ({ page }) => {
  await page.goto('/terms/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Terms of use');
  await expect(page.getByRole('heading', { level: 2, name: 'Room bookings' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'MedFriend' })).toBeVisible();
});

test('every page links to the privacy page and terms', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy/');
  await expect(footer.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms/');
});

test('forms show the privacy line', async ({ page }) => {
  for (const path of ['/login/', '/contact/']) {
    await page.goto(path);
    await expect(page.locator('.privacy-notice').first(), path).toContainText('How we use this');
  }
});
