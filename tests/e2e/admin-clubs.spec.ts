/** The exec spreadsheet and club admin (plan Task 7). Runs last (playwright.config), one test
 *  at a time, because applying a roster replaces everyone's editing access. Seed: student1
 *  on Fake Surgery Club, student2 on Fake Peds Club; community@ is the community admin. */
import { expect, test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });

// Seed accounts sign in several times here; signInAs waits out the resend limit.
test.setTimeout(180_000);
const signIn = signInAs;

async function upload(page: Page, csv: string): Promise<void> {
  await page.goto('/admin/clubs/');
  await page.getByLabel('Exec spreadsheet (.csv)').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Preview' }).click();
}

test("a student can't open the club admin", async ({ page }) => {
  await signIn(page, 'student1@meds.uwo.ca');
  const res = await page.goto('/admin/clubs/');
  expect(res?.status()).toBe(403);
});

test('a spreadsheet with a mistake shows it and cannot be applied', async ({ page }) => {
  await signIn(page, 'community@meds.uwo.ca');
  await upload(page, 'club,name,email,role\nNope Club,Sample,someone@meds.uwo.ca,President\n');
  await expect(page.getByRole('alert')).toContainText("Line 2: club 'Nope Club' not found");
  await expect(page.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

test('applying a spreadsheet replaces who can edit', async ({ page, browser }) => {
  await signIn(page, 'community@meds.uwo.ca');
  await upload(
    page,
    'club,name,email,role\nFake Peds Club,Sample Peds Exec,student2@meds.uwo.ca,President\nFake Wellness Club,Sample Peds Exec,student2@meds.uwo.ca,Treasurer\n',
  );
  await expect(page.getByText('1 added, 1 removed, 1 unchanged.')).toBeVisible();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status')).toContainText('Roster applied: 2 execs');

  const other = await browser.newPage();
  await signIn(other, 'student2@meds.uwo.ca');
  expect((await other.goto('/clubs/fake-wellness-club/edit/'))?.status()).toBe(200);
  await other.close();

  const former = await browser.newPage();
  await signIn(former, 'student1@meds.uwo.ca');
  expect((await former.goto('/clubs/fake-surgery-club/edit/'))?.status()).toBe(403);
  await former.close();
});

test("the council's club sheet lists every exec with their email on the club page", async ({ page }) => {
  await signIn(page, 'community@meds.uwo.ca');
  await upload(
    page,
    'Club Name,Club Type,Campus,"2026/27 Execs (name, email, campus)",Primary Exec Contact for editing webpage\n' +
      'Fake Wellness Club,Specialty Interest Group,B,"Sample Sheet One <sheet.one@meds.uwo.ca> (London); Sample Sheet Two <sheet.two@uwo.ca> (Windsor)",Sample Sheet One <sheet.one@meds.uwo.ca>\n',
  );
  await expect(page.getByText('1 club, 2 execs listed on club pages')).toBeVisible();
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status')).toContainText('Roster applied: 1 exec');

  await page.goto('/clubs/fake-wellness-club/');
  await expect(page.getByRole('heading', { name: 'Executive team' })).toBeVisible();
  for (const [name, email] of [['Sample Sheet One', 'sheet.one@meds.uwo.ca'], ['Sample Sheet Two', 'sheet.two@uwo.ca']]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: email })).toHaveAttribute('href', `mailto:${email}`);
    await expect(page.getByRole('button', { name: `Copy ${email}` })).toBeVisible();
  }
});

test('a club is added, then archived', async ({ page }) => {
  await signIn(page, 'community@meds.uwo.ca');
  await page.goto('/admin/clubs/');
  await page.getByLabel('Club name').fill('Fake New Club');
  await page.getByRole('group', { name: 'Campus' }).getByLabel('London').check();
  await page.getByRole('group', { name: 'Category' }).getByLabel('Specialty Interest Group').check();
  await page.getByRole('button', { name: 'Add club' }).click();
  await expect(page.getByRole('status')).toContainText('Club added');

  await page.goto('/clubs/?q=fake%20new');
  await expect(page.locator('.club-card h2')).toHaveText(['Fake New Club']);

  await page.goto('/admin/clubs/');
  await page.getByRole('button', { name: 'Archive Fake New Club' }).click();
  await expect(page.getByRole('status')).toContainText('Club archived');
  await page.goto('/clubs/?q=fake%20new');
  await expect(page.locator('.club-card h2')).toHaveCount(0);
});

test('clearing the roster needs the typed confirmation', async ({ page }) => {
  await signIn(page, 'community@meds.uwo.ca');
  await page.goto('/admin/clubs/');
  await page.getByRole('button', { name: 'Clear roster' }).click();
  await expect(page.getByRole('alert')).toContainText('Type CLEAR');
  await page.getByLabel('Type CLEAR to confirm').fill('CLEAR');
  await page.getByRole('button', { name: 'Clear roster' }).click();
  await expect(page.getByRole('status')).toContainText('Roster cleared');
  await expect(page.getByText('Currently on the roster: 0 execs across 0 clubs.')).toBeVisible();
});
