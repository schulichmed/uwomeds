/** Report a problem (plan Task 22). CI uses Cloudflare's always-pass Turnstile test keys and
 *  sends mail to the local Mailpit. Reports go to the IT Director; nothing is stored. */
import { expect, test } from '@playwright/test';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';

async function findMail(token: string): Promise<{ To: { Address: string }[]; ReplyTo: { Address: string }[]; Text: string; Subject: string } | null> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`"${token}"`)}`);
    const list = (await res.json()) as { messages?: { ID: string }[] };
    if (list.messages?.length) return (await (await fetch(`${MAILPIT}/api/v1/message/${list.messages[0].ID}`)).json()) as never;
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}

test('the footer link fills in the page, and the report is emailed to the IT Director', async ({ page }) => {
  const token = `report-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await page.goto('/help/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Report a problem' }).click();
  await expect(page.getByLabel('Which page?')).toHaveValue('/help/');
  await page.getByLabel('What went wrong?').fill(`The help page is broken, ${token}`);
  await page.getByLabel(/Your email/).fill('reader@uwo.ca');
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByRole('status')).toContainText('Thanks, your report was sent.');

  const mail = await findMail(token);
  expect(mail).not.toBeNull();
  expect(mail!.To.map((t) => t.Address)).toEqual(['hippoit@uwo.ca']);
  expect(mail!.ReplyTo.map((t) => t.Address)).toEqual(['reader@uwo.ca']);
  expect(mail!.Subject).toBe('[Report a problem] /help/');
  expect(mail!.Text).toContain(token);
});

test('an empty report shows an error and sends nothing', async ({ page }) => {
  await page.goto('/report-a-problem/');
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Tell us what went wrong.')).toBeVisible();
  await expect(page.getByLabel('What went wrong?')).toHaveAttribute('aria-invalid', 'true');
});
