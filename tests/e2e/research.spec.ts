/** Research opportunities (plan Task 31). CI uses Cloudflare's always-pass Turnstile test keys,
 *  which accept any token, and Mailpit. Seed: research.editor@meds.uwo.ca is the research
 *  editor; the "research" list holds research.list@uwo.ca. */
import { expect, test, type Page } from '@playwright/test';
import { mailCount, signInAs } from './helpers';

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
const LIST = 'research.list@uwo.ca';
const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const TITLE = `Fake sleep study ${stamp}`;
const CONTACT = `researcher-${stamp}@example.com`;
const DESCRIPTION = `A fake study for testing. ${'Every word of this long description shows in full on the card. '.repeat(4)}End ${stamp}.`;

async function latestText(to: string): Promise<string> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
  const list = (await res.json()) as { messages?: { ID: string }[] };
  if (!list.messages?.length) return '';
  return ((await (await fetch(`${MAILPIT}/api/v1/message/${list.messages[0].ID}`)).json()) as { Text: string }).Text;
}
async function waitFor(fn: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 40 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 250));
}
const card = (page: Page) => page.locator('.research-card', { hasText: TITLE });

test('a signed-out visitor submits; the list gets one link-only email', async ({ page }) => {
  const before = await mailCount(LIST);
  await page.goto('/research/submit/');
  await page.getByLabel('Study title').fill(TITLE);
  await page.getByLabel('Description of the study').fill(DESCRIPTION);
  await page.getByLabel('Time commitment (optional)').fill('One 30-minute session');
  await page.getByRole('group', { name: 'Nature of participation' }).getByLabel('In person').check();
  await page.getByRole('group', { name: 'Campus, if in person' }).getByLabel('London').check();
  await page.getByRole('group', { name: 'Are participants paid or compensated?' }).getByLabel('Yes').check();
  await page.getByLabel('Compensation details (optional)').fill('A $20 gift card');
  await page.getByLabel('Contact name').fill('Sample Researcher');
  await page.getByLabel('Contact email').fill(CONTACT);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanks, we received it');

  await waitFor(async () => (await mailCount(LIST)) > before);
  expect(await mailCount(LIST)).toBe(before + 1);
  const notice = await latestText(LIST);
  expect(notice).toContain('/admin/research/');
  expect(notice).not.toContain(stamp);
  await waitFor(async () => (await mailCount(CONTACT)) > 0);
  expect(await latestText(CONTACT)).toContain(TITLE);

  await page.goto('/academic/');
  await expect(card(page)).toHaveCount(0);
});

test('the research editor approves; the card shows in full; the private link withdraws it', async ({ page, browser }) => {
  await signInAs(page, 'research.editor@meds.uwo.ca');
  await page.goto('/admin/research/');
  await page.getByRole('button', { name: `Approve ${TITLE}` }).click();
  await expect(page.getByRole('status')).toContainText('Approved');

  const visitor = await browser.newPage();
  await visitor.goto('/academic/');
  await expect(card(visitor)).toContainText(`End ${stamp}.`);
  await expect(card(visitor)).toContainText('A $20 gift card');
  await visitor.goto('/academic/?campus=windsor');
  await expect(card(visitor)).toBeHidden();

  // Search: ?q= on the server (contact name, any case), and instantly as you type.
  await visitor.goto('/academic/?q=SAMPLE%20researcher');
  await expect(card(visitor)).toBeVisible();
  await visitor.goto(`/academic/?q=nothing-${stamp}`);
  await expect(card(visitor)).toBeHidden();
  await expect(visitor.getByText('No studies match these filters.')).toBeVisible();
  await visitor.getByLabel('Search studies').fill(`end ${stamp}`);
  await expect(card(visitor)).toBeVisible();
  await visitor.getByLabel('Search studies').fill(`nothing-${stamp}`);
  await expect(card(visitor)).toBeHidden();

  await waitFor(async () => (await mailCount(CONTACT)) > 1);
  const link = /https?:\/\/\S+\/research\/manage\/\?t=[A-Za-z0-9_-]+/.exec(await latestText(CONTACT))?.[0] ?? '';
  expect(link).not.toBe('');
  await visitor.goto(new URL(link).pathname + new URL(link).search);
  await expect(visitor.getByText('Listed on Academic Resources')).toBeVisible();
  await visitor.getByRole('button', { name: 'Withdraw this listing' }).click();
  await expect(visitor.getByRole('status')).toContainText('Withdrawn');
  await visitor.goto('/academic/');
  await expect(card(visitor)).toHaveCount(0);

  // The research editor puts it back up from "Taken down or withdrawn", then takes it down.
  await page.goto('/admin/research/');
  await page.getByRole('button', { name: `Put back up ${TITLE}` }).click();
  await expect(page.getByRole('status')).toContainText('Put back up');
  await visitor.goto('/academic/');
  await expect(card(visitor)).toBeVisible();
  await page.getByRole('button', { name: `Take down ${TITLE}` }).click();
  await expect(page.getByRole('status')).toContainText('Taken down');
  await expect(page.getByRole('button', { name: `Put back up ${TITLE}` })).toBeVisible();
  await visitor.goto('/academic/');
  await expect(card(visitor)).toHaveCount(0);
  await visitor.close();
});

test('a student cannot open the approval page', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  expect((await page.goto('/admin/research/'))?.status()).toBe(403);
});

test('a sixth submission in a day from one email is refused', async ({ page, baseURL }) => {
  const email = `busy-${stamp}@example.com`;
  const post = (n: number) => page.request.post('/research/submit/', {
    headers: { origin: new URL(baseURL ?? '').origin },
    form: {
      title: `Fake busy study ${n} ${stamp}`, description: 'x', participation: 'online', compensated: 'no',
      contact_name: 'Sample Researcher', contact_email: email, 'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX',
    },
    maxRedirects: 0,
  });
  for (let n = 1; n <= 5; n++) expect((await post(n)).status(), `submission ${n}`).toBe(303);
  const sixth = await post(6);
  expect(sixth.status()).toBe(400);
  expect(await sixth.text()).toContain('5 submissions today');
});
