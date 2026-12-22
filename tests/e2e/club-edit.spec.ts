/** Execs edit their club (plan Task 6). Runs after the main e2e project (playwright.config),
 *  because it changes the Fake Surgery Club that clubs.spec.ts reads. Seed: student1 is on
 *  the Fake Surgery Club roster, student2 on the Fake Peds Club roster and in the Fake Surgery
 *  Club's exec list (board access only). */
import { expect, test } from '@playwright/test';
import { fresh, signInAs } from './helpers';

// Seed accounts sign in several times here; signInAs waits out the resend limit.
test.setTimeout(180_000);
const signIn = signInAs;

test('an exec edits their club and sees it on the public page', async ({ page }) => {
  await signIn(page, 'student1@meds.uwo.ca');
  await page.goto('/');
  await page.getByRole('link', { name: 'My club: Fake Surgery Club' }).click();
  await expect(page).toHaveURL(/\/clubs\/mine\/$/);
  await page.getByRole('link', { name: 'Club page', exact: true }).click();
  await expect(page).toHaveURL(/\/clubs\/fake-surgery-club\/$/);
  await page.getByRole('link', { name: 'Edit this club' }).click();
  await expect(page.getByRole('heading', { name: 'Edit Fake Surgery Club' })).toBeVisible();

  await page.getByRole('button', { name: 'Add a link' }).click();
  await page.getByLabel('Social link').last().fill('https://www.tiktok.com/@fakesurgeryclub');
  await page.getByRole('button', { name: 'Add an exec' }).click();
  await page.getByLabel('Name').last().fill('Sample Newcomer');
  await page.getByLabel('Role').last().fill('VP Events');
  await page.getByLabel('Announcements').fill('Suture night on Friday.');
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page).toHaveURL(/\/clubs\/fake-surgery-club\/\?saved=1$/);
  await expect(page.getByRole('status')).toHaveText('Saved. Your club page is updated.');
  await expect(page.getByText('Sample Newcomer')).toBeVisible();
  await expect(page.getByText('Sample President')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fake Surgery Club on TikTok' })).toBeVisible();
  await expect(page.getByText('Suture night on Friday.')).toBeVisible();

  // Signed out, the public page shows the same.
  await page.context().clearCookies();
  await page.goto('/clubs/fake-surgery-club/');
  await expect(page.getByText('Sample Newcomer')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit this club' })).toHaveCount(0);
});

test('a bad link is explained and nothing is saved', async ({ page }) => {
  await signIn(page, 'student1@meds.uwo.ca');
  await page.goto('/clubs/fake-surgery-club/edit/');
  await page.getByLabel('Social link').first().fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText("isn't a web link");
  await page.goto('/clubs/fake-surgery-club/');
  await expect(page.getByRole('link', { name: 'Fake Surgery Club on Instagram' })).toBeVisible();
});

test("an exec can't edit another club", async ({ page }) => {
  await signIn(page, 'student1@meds.uwo.ca');
  const res = await page.goto('/clubs/fake-peds-club/edit/');
  expect(res?.status()).toBe(403);
  await expect(page.getByRole('heading', { name: "You can't edit this club" })).toBeVisible();
});

test('a student on no roster sees no edit button or My club link', async ({ page }) => {
  await signIn(page, fresh());
  await page.goto('/clubs/fake-surgery-club/');
  await expect(page.getByRole('link', { name: 'Edit this club' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^My club/ })).toHaveCount(0);
});

test('signed out, the edit page asks you to sign in', async ({ page }) => {
  await page.goto('/clubs/fake-surgery-club/edit/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Fclubs%2Ffake-surgery-club%2Fedit%2F/);
});

test('an exec ticks off the club year and uses the task board', async ({ page }) => {
  await signIn(page, 'student2@meds.uwo.ca');
  await page.goto('/clubs/mine/');
  await page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Fake Peds Club' }) }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/clubs\/fake-peds-club\/dashboard\/$/);
  await expect(page.getByRole('heading', { name: /The club year/ })).toContainText('0 of 7 done');
  await page.getByRole('button', { name: 'Club budget: mark done' }).click();
  await expect(page.getByRole('status')).toHaveText('Updated.');
  await expect(page.getByRole('heading', { name: /The club year/ })).toContainText('1 of 7 done');
  await expect(page.getByRole('link', { name: 'Edit the club page' })).toHaveAttribute('href', '/clubs/fake-peds-club/edit/');

  await page.getByText('Add your Google Drive folder').click();
  await page.getByLabel('Link to your Google Drive folder').fill('https://drive.google.com/drive/folders/fake');
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await expect(page.getByRole('link', { name: 'Google Drive folder' })).toHaveAttribute('href', 'https://drive.google.com/drive/folders/fake');

  // The task board sits on the dashboard under the timeline, laid out like the OSM board:
  // initiatives, status menus, filters, timeline. The old board address lands here.
  await page.goto('/clubs/fake-peds-club/tasks/');
  await expect(page).toHaveURL(/\/clubs\/fake-peds-club\/dashboard\/#board$/);
  await expect(page.getByRole('heading', { name: 'Task board', level: 2 })).toBeVisible();
  await page.getByText('Add a task').click();
  const add = page.locator('#add');
  await add.getByLabel('What needs doing').fill('Book the suture lab');
  await add.getByLabel('Initiative', { exact: true }).selectOption('__new');
  await add.getByLabel('New initiative name').fill('Suture Night');
  await add.getByLabel('Another owner').fill('VP Events');
  await page.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('status')).toHaveText('Task added.');
  const night = page.getByRole('region', { name: 'Suture Night' });
  const row = night.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Book the suture lab' }) });
  await expect(row).toContainText('VP Events');
  await row.getByLabel('Status of Book the suture lab').selectOption('doing');
  await expect(page.getByRole('status')).toHaveText('Updated.');
  await expect(page.getByLabel('Status of Book the suture lab')).toHaveValue('doing');
  // The budget step ticked on the dashboard is done in the Club year section.
  await expect(page.getByRole('region', { name: 'Club year', exact: true }).getByLabel('Status of Club budget')).toHaveValue('done');

  await page.locator('#fOwner').selectOption('VP Events');
  await expect(page.getByRole('region', { name: 'Club year', exact: true })).toBeHidden();
  await expect(night).toBeVisible();
  await page.locator('#fOwner').selectOption('');
  await page.getByRole('button', { name: 'Timeline' }).click();
  await expect(page.getByText('Initiative / task')).toBeVisible();
  await page.getByRole('button', { name: 'List' }).click();

  await page.getByRole('link', { name: 'Delete Book the suture lab' }).click();
  await page.getByRole('button', { name: 'Yes, delete Book the suture lab' }).click();
  await expect(page.getByRole('status')).toHaveText('Task removed.');
  await expect(page.getByRole('heading', { name: 'Book the suture lab' })).toHaveCount(0);
});

test("an exec can't open another club's dashboard or board", async ({ page }) => {
  await signIn(page, 'student1@meds.uwo.ca');
  expect((await page.goto('/clubs/fake-peds-club/dashboard/'))?.status()).toBe(403);
  await expect(page.getByRole('heading', { name: "This dashboard is for the club's execs" })).toBeVisible();
  await page.goto('/clubs/fake-peds-club/tasks/');
  await expect(page).toHaveURL(/\/clubs\/fake-peds-club\/dashboard\/#board$/);
  await expect(page.getByRole('heading', { name: "This dashboard is for the club's execs" })).toBeVisible();
});

test('signed out, the dashboard and My clubs ask you to sign in', async ({ page }) => {
  await page.goto('/clubs/fake-surgery-club/dashboard/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Fclubs%2Ffake-surgery-club%2Fdashboard%2F/);
  await page.goto('/clubs/mine/');
  await expect(page).toHaveURL(/\/login\/\?next=%2Fclubs%2Fmine%2F/);
});

test('every exec uses the board, and execs add and remove helpers', async ({ page, browser }) => {
  // student2 is in the Fake Surgery Club's exec list but isn't its primary contact.
  await signIn(page, 'student2@meds.uwo.ca');
  await page.goto('/clubs/mine/');
  const surgery = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Fake Surgery Club' }) });
  await expect(surgery.getByText('You use the dashboard and task board.')).toBeVisible();
  await expect(surgery.getByRole('link', { name: 'Edit the club page' })).toHaveCount(0);
  await surgery.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/clubs\/fake-surgery-club\/dashboard\/$/);
  await expect(page.getByText("Your club's primary contact edits the club page.")).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit the club page' })).toHaveCount(0);

  const people = page.getByRole('region', { name: 'Who can see this board' });
  await expect(people.getByRole('listitem').filter({ hasText: 'Sample President' })).toContainText('Edits the club page');
  await expect(people.getByText('Sample Treasurer')).toBeVisible();
  await people.getByLabel(/Add a helper/).fill('someone@example.com');
  await people.getByRole('button', { name: 'Add helper' }).click();
  await expect(page.getByRole('alert')).toContainText('Use your Western email');
  await page.getByRole('region', { name: 'Who can see this board' }).getByLabel(/Add a helper/).fill('Staff1@UWO.ca');
  await page.getByRole('button', { name: 'Add helper' }).click();
  await expect(page.getByRole('status')).toHaveText("Helper added. They'll find the board under My clubs when they sign in with that email.");
  await expect(page.getByRole('region', { name: 'Who can see this board' }).getByText('staff1@uwo.ca')).toBeVisible();
  expect((await page.goto('/clubs/fake-surgery-club/edit/'))?.status()).toBe(403);

  // The helper uses the board in their own browser, but can't edit the page or add helpers.
  const helperContext = await browser.newContext();
  const helper = await helperContext.newPage();
  await signIn(helper, 'staff1@uwo.ca');
  await helper.goto('/clubs/mine/');
  await expect(helper.getByRole('heading', { name: 'Fake Surgery Club' })).toBeVisible();
  await helper.getByRole('link', { name: 'Task board', exact: true }).click();
  await expect(helper).toHaveURL(/\/clubs\/fake-surgery-club\/dashboard\/#board$/);
  await helper.getByText('Add a task').click();
  await helper.locator('#add').getByLabel('What needs doing').fill('Print the sign-up sheet');
  await helper.getByRole('button', { name: 'Add task' }).click();
  await expect(helper.getByRole('status')).toHaveText('Task added.');
  await helper.goto('/clubs/fake-surgery-club/dashboard/');
  const helperPeople = helper.getByRole('region', { name: 'Who can see this board' });
  await expect(helperPeople.getByText('staff1@uwo.ca')).toBeVisible();
  await expect(helperPeople.getByLabel(/Add a helper/)).toHaveCount(0);
  await expect(helperPeople.getByRole('button', { name: /Remove the helper/ })).toHaveCount(0);
  expect((await helper.goto('/clubs/fake-surgery-club/edit/'))?.status()).toBe(403);
  expect((await helper.goto('/clubs/fake-peds-club/dashboard/'))?.status()).toBe(403);

  // The exec removes the helper, and the helper's access ends at once.
  await page.goto('/clubs/fake-surgery-club/dashboard/');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove the helper staff1@uwo.ca' }).click();
  await expect(page.getByRole('status')).toHaveText('Helper removed.');
  await expect(page.getByRole('region', { name: 'Who can see this board' }).getByText('staff1@uwo.ca')).toHaveCount(0);
  expect((await helper.goto('/clubs/fake-surgery-club/dashboard/'))?.status()).toBe(403);
  await helperContext.close();
});
