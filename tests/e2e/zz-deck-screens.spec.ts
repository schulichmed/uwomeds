// Screenshots only, for the council meeting slides. Throwaway: never merged.
import { test, type Page } from '@playwright/test';
import { signInAs } from './helpers';

test.use({ viewport: { width: 1280, height: 800 } });
test.setTimeout(240_000);

async function snap(page: Page, path: string, name: string) {
  try {
    await page.goto(path);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(700);
    await page.screenshot({ path: `test-results/screens/deck-${name}.png` });
  } catch (e) { console.log(`skip ${name}: ${e}`); }
}

const ROLES: [string, string, [string, string][]][] = [
  ['president', 'hippo.president@uwo.ca', [['/admin/', 'admin'], ['/admin/elections/', 'elections'], ['/council/president/', 'page']]],
  ['academic', 'hippo.academic@uwo.ca', [['/admin/', 'admin'], ['/admin/research/', 'research'], ['/edit/', 'edit']]],
  ['internal', 'hippo.internal@uwo.ca', [['/admin/', 'admin'], ['/admin/calendar/', 'calendar']]],
  ['comms', 'hippo.comms@uwo.ca', [['/admin/', 'admin'], ['/edit/', 'edit']]],
  ['events', 'hippo.events@uwo.ca', [['/admin/', 'admin'], ['/admin/calendar/', 'calendar']]],
  ['windsor', 'hippo.windsor@uwo.ca', [['/admin/', 'admin']]],
  ['it', 'hippo.it@uwo.ca', [['/admin/', 'admin'], ['/admin/people/', 'people'], ['/admin/recipients/', 'recipients']]],
  ['clubs', 'hippo.clubs@uwo.ca', [['/admin/', 'admin'], ['/admin/clubs/', 'clubs'], ['/admin/club-forms/', 'club-forms']]],
  ['booking', 'booking.admin@meds.uwo.ca', [['/admin/', 'admin'], ['/admin/bookings/', 'bookings']]],
  ['exec', 'student1@meds.uwo.ca', [['/clubs/mine/', 'mine'], ['/clubs/fake-surgery-club/dashboard/', 'dashboard'], ['/clubs/fake-surgery-club/tasks/', 'tasks'], ['/clubs/fake-surgery-club/budget/', 'budget'], ['/guide/', 'guide']]],
];

for (const [key, email, pages] of ROLES) {
  test(`deck: ${key}`, async ({ page }) => {
    await signInAs(page, email);
    for (const [path, name] of pages) await snap(page, path, `${key}-${name}`);
  });
}

test('deck: public pages', async ({ page }) => {
  for (const [path, name] of [['/', 'home'], ['/council/', 'council'], ['/council/vp-internal/', 'position'], ['/calendar/', 'calendar'], ['/room-booking/', 'room-booking'], ['/elections/', 'elections'], ['/guide/', 'guide']]) {
    await snap(page, path, `public-${name}`);
  }
});

test('deck: finance tour prompt and cursor', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hippo-tour-auto', '1'));
  await signInAs(page, 'hippo.finance@uwo.ca');
  await page.goto('/admin/');
  const bar = page.getByRole('region', { name: 'Guide tour' });
  await bar.waitFor({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/screens/deck-finance-prompt.png' });
  await bar.getByRole('button', { name: 'Start the tour' }).click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/screens/deck-finance-tour.png' });
  await bar.getByRole('button', { name: 'End tour' }).click().catch(() => {});
  await snap(page, '/admin/budgets/', 'finance-budgets');
  await snap(page, '/admin/export/', 'finance-export');
});

test('deck: task board tour cursor', async ({ page }) => {
  await signInAs(page, 'student2@meds.uwo.ca');
  await page.goto('/guide/');
  await page.getByRole('link', { name: 'Add a task and give it to someone' }).click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/screens/deck-boardtour-1.png' });
  await page.locator('a.button', { hasText: 'Dashboard' }).first().click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/screens/deck-boardtour-2.png' });
});
