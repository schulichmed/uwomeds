// Screenshots only, for the council meeting slides. Throwaway: never merged.
import { test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.use({ viewport: { width: 1280, height: 800 } });
test.setTimeout(300_000);

async function snap(page: Page, path: string, name: string, scrollTo?: string) {
  try {
    await page.goto(path, { timeout: 30_000 });
    await page.waitForLoadState('load').catch(() => {});
    if (scrollTo) await page.getByText(scrollTo).first().scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/screens/deck3-${name}.png` });
  } catch (e) { console.log(`skip ${name}: ${e}`); }
}

for (const [p, n, s] of [
  ['/research/submit/', 'research-submit'], ['/calendar/', 'calendar-subscribe', 'Subscribe'], ['/medfriend/', 'medfriend'],
  ['/search/?q=budget', 'search'], ['/elections/nominate/', 'nominate'], ['/clubs/mine/', 'mine'],
] as [string, string, string?][]) {
  test(`deck3: ${n}`, async ({ page }) => {
    await signInAs(page, 'student1@meds.uwo.ca');
    await snap(page, p, n, s);
  });
}
