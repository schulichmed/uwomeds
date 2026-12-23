// Screenshots only, for the council meeting slides. Throwaway: never merged.
import { test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.use({ viewport: { width: 1280, height: 800 } });
test.setTimeout(240_000);

async function snap(page: Page, path: string, name: string, scrollTo?: string) {
  try {
    await page.goto(path);
    await page.waitForLoadState('networkidle').catch(() => {});
    if (scrollTo) await page.getByText(scrollTo).first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/screens/deck2-${name}.png` });
  } catch (e) { console.log(`skip ${name}: ${e}`); }
}

test('deck2: student', async ({ page }) => {
  await signInAs(page, 'student1@meds.uwo.ca');
  for (const [p, n, s] of [
    ['/room-booking/', 'room-booking'], ['/clubs/fake-surgery-club/', 'club-page'], ['/clubs/propose/', 'propose'],
    ['/clubs/fake-surgery-club/transition/', 'transition'], ['/clubs/fake-surgery-club/budget/', 'budget'],
    ['/research/submit/', 'research-submit'], ['/contact/', 'contact'], ['/report-a-problem/', 'report'],
    ['/elections/nominate/', 'nominate'], ['/calendar/', 'calendar-subscribe', 'Subscribe'], ['/search/?q=budget', 'search'],
    ['/medfriend/', 'medfriend'], ['/medfriend-carry-over/', 'carry-over'], ['/clubs/mine/', 'mine'], ['/documents/', 'documents'],
  ] as [string, string, string?][]) await snap(page, p, n, s);
});

test('deck2: president elections', async ({ page }) => {
  await signInAs(page, 'hippo.president@uwo.ca');
  await snap(page, '/admin/elections/', 'admin-elections');
  await snap(page, '/council/president/', 'position-president');
});

test('deck2: calendar editor', async ({ page }) => {
  await signInAs(page, 'hippo.internal@uwo.ca');
  await snap(page, '/admin/calendar/', 'admin-calendar', 'Repeats');
});
