/** Elections by the By-law (2026-12-22): the President sets up an election with no help from
 *  the IT Director: the By-law, terms of reference and platform templates are ready, documents
 *  upload from the admin page, short timelines are flagged, President positions get 700 words,
 *  and the President keeps the nomination notice list. Nothing here is published. */
import { expect, test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.setTimeout(180_000);

async function shoot(page: Page, name: string) {
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.screenshot({ path: `test-results/screens/${name}-${tag}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test('the election documents are on the site', async ({ page, request }) => {
  for (const f of ['elections-bylaw', 'terms-of-reference-fall-2025', 'platform-template-president', 'platform-template-vp', 'platform-template-other']) {
    expect((await request.get(`/documents/elections/${f}.docx`)).status()).toBe(200);
  }
  await page.goto('/elections/');
  await expect(page.getByRole('link', { name: 'Elections By-law' })).toHaveAttribute('href', '/documents/elections/elections-bylaw.docx');
});

test('the President sets up an election by the By-law, without the IT Director', async ({ page }) => {
  await signInAs(page, 'hippo.president@uwo.ca');
  await page.goto('/admin/elections/');
  const title = `Fake bylaw election ${Date.now()}`;
  await page.getByLabel('New election title').fill(title);
  await page.getByRole('button', { name: 'Create election' }).click();
  await expect(page.getByRole('status')).toContainText('Election created');

  // New elections start with the By-law, terms of reference and templates in Resources.
  await expect(page.getByLabel('Resources')).toHaveValue(/elections-bylaw\.docx/);
  await expect(page.getByLabel('Resources')).toHaveValue(/platform-template-president\.docx/);
  await expect(page.getByLabel('Rules')).toHaveValue(/700 words/);

  // A timeline shorter than the By-law's minimums is flagged.
  await page.getByLabel('Notice of election').fill('2027-09-08T09:00');
  await page.getByLabel('Nominations open').fill('2027-09-09T09:00');
  await page.getByLabel('Nominations close').fill('2027-09-09T21:00');
  await page.getByRole('button', { name: 'Save election' }).click();
  const warn = page.getByTestId('bylaw-warnings');
  await expect(warn).toContainText('at least 7 days');
  await expect(warn).toContainText('at least 28 hours');

  // Upload a document; it is added to Resources.
  await page.getByLabel('Title', { exact: true }).last().fill('Fake notice of election');
  await page.getByLabel('File', { exact: true }).setInputFiles({ name: 'notice.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% fake\n') });
  await page.getByRole('button', { name: 'Upload and add to Resources' }).click();
  await expect(page.getByRole('status')).toContainText('Document uploaded');
  await expect(page.getByLabel('Resources')).toHaveValue(/\[Fake notice of election\]\(http.*\/site-media\/elections\/notice-/);

  // A President position: 700 words and 4 minutes.
  await page.getByLabel('Position', { exact: true }).last().fill('President');
  await page.locator('#new-kind').selectOption('president');
  await page.getByRole('button', { name: 'Add position' }).click();
  await expect(page.getByRole('status')).toContainText('Position saved');
  await expect(page.locator('select[name="kind"]').first()).toHaveValue('president');

  // The President keeps the notice list.
  await page.getByLabel('Add an address').fill('hippo.president@uwo.ca');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Address added');
  await expect(page.getByRole('region', { name: 'Who gets nomination notices' })).toContainText('hippo.president@uwo.ca');
  await shoot(page, 'elections-admin');

  // Clean up: nothing was nominated, so the election can be deleted.
  await page.getByLabel('Type the title to confirm').fill(title);
  await page.getByRole('button', { name: 'Delete election' }).click();
  await expect(page.getByRole('status')).toContainText('Election deleted');
});
