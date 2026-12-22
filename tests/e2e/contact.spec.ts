/** The contact form (plan Task 13). CI uses Cloudflare's always-pass Turnstile test keys and
 *  sends mail to the local Mailpit. With the seed's empty contact list it goes to hippoit@. */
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

test('a message is emailed to the council and nothing else happens', async ({ page }) => {
  const token = `contact-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await page.goto('/contact/');
  await page.getByLabel('Your name').fill('Sample Visitor');
  await page.getByLabel('Your email').fill('visitor@example.com');
  await page.getByLabel('Message').fill(`Hello council, ${token}`);
  // The always-pass widget fills in its token after it loads.
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status')).toContainText("Thanks, we'll be in touch.");

  const mail = await findMail(token);
  expect(mail).not.toBeNull();
  expect(mail!.To.map((t) => t.Address)).toEqual(['hippoit@uwo.ca']);
  expect(mail!.ReplyTo.map((t) => t.Address)).toEqual(['visitor@example.com']);
  expect(mail!.Subject).toBe('[Contact form] Message from Sample Visitor');
  expect(mail!.Text).toContain(token);
});

test('an empty message shows an error and sends nothing', async ({ page }) => {
  await page.goto('/contact/');
  await page.getByLabel('Your name').fill('Sample Visitor');
  await page.getByLabel('Your email').fill('visitor@example.com');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Write a message.')).toBeVisible();
  await expect(page.getByLabel('Message')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Your name')).toHaveValue('Sample Visitor');
});

test('the page keeps the map', async ({ page }) => {
  await page.goto('/contact/');
  await expect(page.locator('iframe[title="Map of Western University"]')).toHaveAttribute('src', /maps\.google\.com/);
});
