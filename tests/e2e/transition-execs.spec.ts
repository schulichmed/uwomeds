/** Next year's execs from the transition report (Noor, 2026-12-23): a club sends its report
 *  naming the incoming execs and webpage manager; Community Relations applies it; the incoming
 *  manager signs in and can edit the club page. Uses its own new club, so other tests' clubs
 *  are untouched. */
import { expect, test } from '@playwright/test';
import { fresh, signInAs } from './helpers';

test('applying a transition report gives the club its incoming execs', async ({ browser }) => {
  const tag = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const clubName = `Fake Transition Club ${tag}`;
  const slug = `fake-transition-club-${tag}`;
  const incoming = fresh();

  // Community Relations adds the club.
  const cr = await (await browser.newContext()).newPage();
  await signInAs(cr, 'community@meds.uwo.ca');
  await cr.goto('/admin/clubs/');
  await cr.getByLabel('Club name').fill(clubName);
  await cr.getByRole('checkbox', { name: 'London' }).first().check();
  await cr.getByRole('button', { name: 'Add club' }).click();

  // An outgoing exec sends the transition report.
  const exec = await (await browser.newContext()).newPage();
  await signInAs(exec, fresh());
  await exec.goto(`/clubs/${slug}/transition/`);
  await exec.getByRole('group', { name: 'Is your club continuing next year?' }).getByLabel('Yes').check();
  await exec.getByRole('group', { name: 'Which campus is the club active on?' }).getByLabel('London').check();
  await exec.getByLabel(/^Current execs/).fill('Outgoing Exec, outgoing.exec@meds.uwo.ca, London');
  await exec.getByLabel('Incoming execs for next year').fill(`Incoming Lead, ${incoming}, London\nSecond Incoming, second.incoming@meds.uwo.ca, London`);
  await exec.getByLabel('Incoming webpage manager').fill(`Incoming Lead, ${incoming}`);
  await exec.getByLabel('How many members does the club have?').fill('12');
  await exec.getByRole('group', { name: 'Do you have a faculty advisor?' }).getByLabel('No').check();
  await exec.getByRole('group', { name: 'How many events did you hold this year?' }).getByLabel('2', { exact: true }).check();
  await exec.getByLabel('Name and date of your first event').fill('Fake talk, October');
  await exec.getByLabel('Name and date of your second event').fill('Fake workshop, February');
  await exec.getByLabel("Your club's allocated budget this year").fill('$0');
  await exec.getByLabel('Total spent on club expenses').fill('no expenses');
  await exec.getByLabel("Your club's transition document").setInputFiles({ name: 'transition.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% fake\n') });
  await exec.getByRole('button', { name: 'Send the transition report' }).click();
  await expect(exec.getByRole('status')).toHaveText('Thanks. Your transition report was sent.');

  // Before it's applied, the incoming manager can't edit the page.
  const next = await (await browser.newContext()).newPage();
  await signInAs(next, incoming);
  await next.goto(`/clubs/${slug}/edit/`);
  await expect(next.getByText("You can only edit your own club's page.")).toBeVisible();

  // Community Relations applies it.
  await cr.goto('/admin/club-forms/');
  const row = cr.getByRole('row').filter({ hasText: clubName });
  await row.getByRole('button', { name: "Make these next year's execs" }).click();
  await expect(cr.getByRole('status')).toContainText(`${clubName} now has its incoming execs`);
  await expect(cr.getByRole('row').filter({ hasText: clubName })).toContainText('Applied');

  // The incoming manager can now edit, and the club page lists the incoming execs.
  await next.goto(`/clubs/${slug}/edit/`);
  await expect(next.getByText("You're on this club's exec roster")).toBeVisible();
  await next.goto(`/clubs/${slug}/`);
  await expect(next.getByText('Incoming Lead')).toBeVisible();
  await expect(next.getByText('Second Incoming')).toBeVisible();
  await expect(next.getByText('Outgoing Exec')).toHaveCount(0);
});
