/** Club budgets (Noor, 2026-12-21). Seed: student1 is on the Fake Surgery Club roster;
 *  finance@meds.uwo.ca gets the finance_admin role (VP Finance) at first sign-in. All fake. */
import { expect, test } from '@playwright/test';
import { fresh, signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

test('an exec fills in, saves and submits the club budget', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  await page.goto('/clubs/fake-surgery-club/dashboard/');
  await page.getByRole('link', { name: 'Budget form' }).click();
  await expect(page).toHaveURL(/\/clubs\/fake-surgery-club\/budget\/$/);
  await expect(page.getByRole('heading', { name: 'Club budget' })).toBeVisible();
  // Prefilled from the club page.
  await expect(page.getByLabel('Club name')).toHaveValue('Fake Surgery Club');
  await expect(page.getByLabel('Club execs')).toHaveValue(/Sample President, student1@meds\.uwo\.ca/);

  await page.getByLabel('Event name').first().fill('Fake Suture Night');
  await page.getByLabel('London attendance').first().fill('30-40');
  await page.getByLabel('Event 1, line 1: item').fill('Food');
  await page.getByLabel('Event 1, line 1: cost per item').fill('20-25');
  await page.getByLabel('Event 1, line 1: total').fill('250');
  await page.getByRole('button', { name: 'Add another cost line' }).first().click();
  await page.getByLabel('Event 1, line 2: item').fill('Sutures');
  await page.getByLabel('Event 1, line 2: total').fill('$1,000.50');
  // Totals add up as you type.
  await expect(page.getByTestId('budget-grand')).toHaveText('$1,250.50');

  await page.getByRole('button', { name: 'Add another event' }).click();
  await expect(page.getByRole('group', { name: 'Event 2' })).toBeVisible();
  await page.getByRole('group', { name: 'Other request 1' }).getByLabel('Item', { exact: true }).fill('Website');
  await page.getByRole('group', { name: 'Other request 1' }).getByLabel('Total ($)').fill('60');
  await expect(page.getByTestId('budget-grand')).toHaveText('$1,310.50');

  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status')).toHaveText("Draft saved. It isn't sent until you submit it.");
  await expect(page.getByLabel('Event 1, line 2: total')).toHaveValue('1000.5');
  await expect(page.getByTestId('budget-grand')).toHaveText('$1,310.50');

  // A range in a total is explained, and nothing is sent.
  await page.getByLabel('Event 1, line 1: total').fill('20-25');
  await page.getByRole('button', { name: 'Submit to the VP Finance' }).click();
  await expect(page.getByRole('alert')).toContainText('Put a range like "20-25" in the cost per item');
  await page.getByLabel('Event 1, line 1: total').fill('250');
  await page.getByRole('button', { name: 'Submit to the VP Finance' }).click();

  await expect(page.getByRole('status')).toHaveText('Thanks. Your budget was sent to the VP Finance.');
  await expect(page.getByRole('heading', { name: /^Status: Sent/ })).toBeVisible();
  await expect(page.getByTestId('budget-requested')).toHaveText('$1,310.50');
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);

  await page.goto('/clubs/fake-surgery-club/dashboard/');
  await expect(page.getByTestId('budget-status')).toHaveText(/^Sent .+, requested \$1,310\.50\.$/);
});

test('the VP Finance allocates an amount and the club sees it', async ({ page, browser }) => {
  await signInAs(page, 'finance@meds.uwo.ca');
  await page.goto('/admin/');
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Budgets' }).click();
  await expect(page.getByRole('heading', { name: 'Club budgets' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: 'Fake Surgery Club' });
  await expect(row).toContainText('Sent, waiting for the VP Finance');
  await expect(row).toContainText('$1,310.50');
  // A club that hasn't sent one shows too.
  await expect(page.getByRole('row').filter({ hasText: 'Fake Wellness Club' })).toContainText('Not started');

  await row.getByRole('link', { name: 'Fake Surgery Club' }).click();
  await expect(page.getByRole('heading', { name: 'Event 1: Fake Suture Night' })).toBeVisible();
  await page.getByLabel('Status', { exact: true }).selectOption('allocated');
  await page.getByLabel('Allocated ($)').fill('900');
  await page.getByLabel('Note to the club').fill('Fake note: food is covered.');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved. The club sees it on its budget page.');
  await expect(page.getByTestId('budget-summary')).toContainText('$900');

  const csv = await page.request.get('/admin/budgets/export/');
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain('Fake Surgery Club,');

  // The exec sees the allocation on the budget page, the dashboard and the transition report.
  const exec = await (await browser.newContext()).newPage();
  await signInAs(exec, 'student1@meds.uwo.ca');
  await exec.goto('/clubs/fake-surgery-club/budget/');
  await expect(exec.getByTestId('budget-allocated')).toHaveText('$900');
  await expect(exec.getByText('Fake note: food is covered.')).toBeVisible();
  await exec.goto('/clubs/fake-surgery-club/dashboard/');
  await expect(exec.getByTestId('budget-status')).toHaveText('Requested $1,310.50, allocated $900.');
  await exec.goto('/clubs/fake-surgery-club/transition/');
  await expect(exec.getByLabel("Your club's allocated budget this year")).toHaveValue('$900');
});

test('a plain student sees no budget and no budgets page', async ({ page }) => {
  await signInAs(page, fresh());
  expect((await page.goto('/clubs/fake-surgery-club/budget/'))?.status()).toBe(403);
  await expect(page.getByRole('heading', { name: "This budget is for the club's execs" })).toBeVisible();
  expect((await page.goto('/admin/budgets/'))?.status()).toBe(403);
  expect((await page.goto('/admin/budgets/export/'))?.status()).toBe(403);
});
