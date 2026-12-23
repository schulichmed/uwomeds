/** Council content from Supabase (plan Task 15). Seed: a fake wellness page, two fake council
 *  members and a fake document. Read-only, so it runs with the main tests. */
import { expect, test } from '@playwright/test';

test('a council page shows the saved text', async ({ page }) => {
  await page.goto('/wellness/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wellness Resource Hub');
  await expect(page.getByText('Fake wellness page for local testing.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Fake section' })).toBeVisible();
});

test('an unknown page is a 404', async ({ page }) => {
  expect((await page.goto('/no-such-page/'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('council members are listed in order', async ({ page }) => {
  await page.goto('/council/');
  // The first list is the members; the "Council emails" list below it is separate.
  const people = page.locator('.org-row:not([data-testid="council-mailboxes"]) > .person');
  // The two seed members, then the real members council migrations add after them (7 or more).
  await expect(people.nth(0)).toContainText('Sample President');
  await expect(people.nth(1)).toContainText('Sample VP Internal');
  await expect(people.nth(2)).toContainText('Will Jeong');
  expect(await people.count()).toBeGreaterThanOrEqual(8);
  // Jennifer Tran's Tachycardia entry (20261222000130) sits with the other Tachycardia producers.
  await expect(people.filter({ hasText: 'Jennifer Tran' })).toHaveCount(1);
});

test('documents link to the copied files', async ({ page, request }) => {
  await page.goto('/documents/');
  const link = page.getByRole('link', { name: 'Fake Constitution' });
  await expect(link).toHaveAttribute('href', '/documents/hippocratic-council-constitution.docx');
  expect((await request.get('/documents/hippocratic-council-constitution.docx')).status()).toBe(200);
});

test('old WordPress addresses redirect', async ({ request }) => {
  for (const [from, to] of [['/council-2/', '/documents/'], ['/home/', '/'], ['/register/', '/login/'], ['/room-booking-copy/', '/'], ['/wp-login.php', '/login/'], ['/hello-world/', '/'], ['/logout/', '/'], ['/clubs_directory/', '/clubs/'], ['/clubs_directory/fake-surgery-club/', '/clubs/fake-surgery-club/'], ['/clubs_directory/no-such-club/', '/clubs/']]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBeGreaterThanOrEqual(300);
    expect(res.status(), from).toBeLessThan(400);
    expect(new URL(res.headers().location ?? '', 'http://x').pathname, from).toBe(to);
  }
});
