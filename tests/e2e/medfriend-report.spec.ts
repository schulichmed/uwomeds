/** MedFriend reports through uwomeds.com (plan Task 28). CI runs with GITHUB_MODE=mock, so
 *  no issue is opened and the endpoint returns what it would have sent. */
import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { fresh, signInThrough } from './helpers';

test.skip(!existsSync('dist/medfriend/fom/quiz.html'), 'run scripts/prepare-medfriend.mjs first');

const report = (page: string) => ({
  site: 'preclerkship', course: 'fom', block: 'b1', qid: 'b1-w1-01-q3', reason: 'typo', note: 'A typo in option B.', page, hp: '',
});

test('signed out, the endpoint refuses', async ({ request }) => {
  const res = await request.post('/api/medfriend/report/', { data: report('https://uwomeds.com/medfriend/fom/b1') });
  expect(res.status()).toBe(401);
});

test('a signed-in report is sent without the reader, and the 21st in a day is refused', async ({ page }) => {
  const email = fresh();
  await signInThrough(page, '/medfriend/fom/quiz', email);
  expect(await page.content()).toContain('"report": "/api/medfriend/report/"');
  const origin = new URL(page.url()).origin;
  const send = () =>
    page.request.post('/api/medfriend/report/', {
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      data: report(`${origin}/medfriend/fom/quiz`),
    });

  const first = await send();
  expect(first.status()).toBe(200);
  const made = (await first.json()) as { url: string; mock: { title: string; body: string } };
  expect(made.url).toMatch(/^https:\/\/github\.com\//);
  expect(made.mock.body).toContain('qid: b1-w1-01-q3');
  expect(made.mock.body).not.toContain(email);
  expect(made.mock.body).not.toContain(email.split('@')[0]);

  for (let i = 2; i <= 20; i++) expect((await send()).status()).toBe(200);
  expect((await send()).status()).toBe(429);

  const evil = await page.request.post('/api/medfriend/report/', {
    headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
    data: report(`${origin}/medfriend/fom/quiz`),
  });
  expect(evil.status()).toBe(403);
});
