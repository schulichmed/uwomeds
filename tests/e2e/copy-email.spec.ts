/** Every email link has a Copy button (Noor, 2026-12-22). */
import { expect, test } from '@playwright/test';

test('an email link copies its address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/privacy/');
  const copy = page.getByRole('button', { name: 'Copy hippoit@uwo.ca' }).first();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hippoit@uwo.ca');
});
