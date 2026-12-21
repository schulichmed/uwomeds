/** Progress carry-over from the old MedFriend address (plan Task 29). */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { fresh, signInThrough } from './helpers';

const OLD = 'https://schulichmed.github.io';
const KEY = 'nsq.fom.v1.b1';

test('the API takes a carry-over only from the old MedFriend address', async ({ request }) => {
  const pre = await request.fetch('/api/medfriend/carry-over/', {
    method: 'OPTIONS',
    headers: { Origin: OLD, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  expect(pre.status()).toBe(204);
  expect(pre.headers()['access-control-allow-origin']).toBe(OLD);
  expect(pre.headers()['access-control-allow-credentials']).toBeUndefined();

  const evil = await request.post('/api/medfriend/carry-over/', { headers: { Origin: 'https://evil.example' }, data: { [KEY]: '{}' } });
  expect(evil.status()).toBe(403);
  expect(evil.headers()['access-control-allow-origin']).toBeUndefined();
});

test('carried progress lands in the account once, and a used link says so', async ({ page, request }) => {
  const ts = Date.now();
  const value = { q1: { lastTs: ts, attempts: [{ ts, ok: true }] } };
  const res = await request.post('/api/medfriend/carry-over/', { headers: { Origin: OLD }, data: { [KEY]: JSON.stringify(value), 'pc-visitor': 'x' } });
  expect(res.status()).toBe(200);
  const { token } = (await res.json()) as { token: string };

  await signInThrough(page, `/medfriend-carry-over/?t=${token}`, fresh());
  await expect(page).toHaveURL(/\/medfriend-carry-over\/\?t=/);
  await page.getByRole('button', { name: 'Add my progress' }).click();
  await expect(page.getByRole('heading', { name: 'Your progress is now in your account' })).toBeVisible();

  const saved = (await (await page.request.get(`/api/medfriend/progress/?key=${encodeURIComponent(KEY)}`)).json()) as { d: string };
  expect(JSON.parse(saved.d)).toEqual(value);

  await page.goto(`/medfriend-carry-over/?t=${token}`);
  await page.getByRole('button', { name: 'Add my progress' }).click();
  await expect(page.getByRole('alert')).toContainText('This link only works for one hour. Go back to your old MedFriend link');
});

test.describe('the moved notice', () => {
  const SITE = 'https://uwomeds.test';
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((site) => ((window as unknown as { MEDFRIEND_SITE: string }).MEDFRIEND_SITE = site), SITE);
    await page.route(`${OLD}/preclerkship/**`, (route) => {
      const path = new URL(route.request().url()).pathname;
      const js = path.endsWith('/carry-over.js');
      route.fulfill({
        status: js ? 200 : path === '/preclerkship/' ? 200 : 404,
        contentType: js ? 'text/javascript' : 'text/html',
        body: readFileSync(js ? 'notice/carry-over.js' : path === '/preclerkship/' ? 'notice/index.html' : 'notice/404.html'),
      });
    });
    await page.route(`${SITE}/**`, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/medfriend/carry-over/')
        return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': OLD }, body: '{"token":"t-123"}' });
      return route.fulfill({ status: 200, contentType: 'text/html', body: `<h1>${url.pathname}${url.search}</h1>` });
    });
  });

  test('with progress, it offers to bring it and does not forward', async ({ page }) => {
    await page.goto(`${OLD}/preclerkship/fom/b1.html`);
    await page.evaluate((key) => localStorage.setItem(key, '{"q1":{"lastTs":1}}'), KEY);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Download all my progress' })).toBeVisible();
    await page.waitForTimeout(3500);
    expect(page.url()).toContain(OLD);
    const sent = page.waitForRequest((r) => r.url().endsWith('/api/medfriend/carry-over/') && r.method() === 'POST');
    await page.getByRole('button', { name: 'Bring my progress to my account' }).click();
    expect(JSON.parse((await sent).postData() ?? '{}')).toEqual({ [KEY]: '{"q1":{"lastTs":1}}' });
    await expect(page).toHaveURL(`${SITE}/medfriend-carry-over/?t=t-123`);
  });

  test('without progress, it forwards to uwomeds.com/medfriend', async ({ page }) => {
    await page.goto(`${OLD}/preclerkship/`);
    await expect(page.getByText('Taking you there now')).toBeVisible();
    await expect(page).toHaveURL(`${SITE}/medfriend/`, { timeout: 6000 });
  });
});
