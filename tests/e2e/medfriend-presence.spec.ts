/** MedFriend's visit counter through uwomeds.com: signed in only, a device counted once, and
 *  the hub's "N visits" pill filled from it. */
import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { fresh, signInThrough } from './helpers';

test.skip(!existsSync('dist/medfriend/index.html'), 'run scripts/prepare-medfriend.mjs first');

test('signed out, the endpoint refuses', async ({ request }) => {
  const res = await request.post('/api/medfriend/presence/', { data: { visitor: 'e2edevice01' } });
  expect(res.status()).toBe(401);
});

test('the hub shows the count, a device counts once, and other sites are refused', async ({ page }) => {
  await signInThrough(page, '/medfriend/', fresh());
  await expect(page.locator('#presence')).toBeVisible();
  await expect(page.locator('#presence [data-total]')).toHaveText(/^\d{1,3}(,\d{3})+$/);

  const origin = new URL(page.url()).origin;
  const send = (visitor: string, from = origin) =>
    page.request.post('/api/medfriend/presence/', {
      headers: { Origin: from, 'Content-Type': 'application/json' },
      data: { visitor },
    });
  const id = `e2e${Date.now().toString(36)}`;
  const first = (await (await send(id)).json()) as { total: number };
  const again = (await (await send(id)).json()) as { total: number };
  expect(again.total).toBe(first.total);
  expect(first.total).toBeGreaterThanOrEqual(3200);

  expect((await send('Not An Id!')).status()).toBe(400);
  expect((await send(id, 'https://evil.example')).status()).toBe(403);
});
