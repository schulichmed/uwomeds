import { describe, expect, it } from 'vitest';
import {
  academicYear,
  checkBoardLink,
  checkHelperEmail,
  MAX_HELPERS,
  checkTask,
  dueState,
  formatDue,
  sortTasks,
  STEP_BY_KEY,
  stepDue,
  stepLink,
  STEPS,
  type Task,
} from '../../src/lib/club-board';

describe('academicYear', () => {
  it('starts on September 1, Toronto time', () => {
    expect(academicYear(new Date('2026-12-21T12:00:00Z'))).toBe('2026-27');
    expect(academicYear(new Date('2027-05-31T12:00:00Z'))).toBe('2026-27');
    expect(academicYear(new Date('2027-09-01T12:00:00Z'))).toBe('2027-28');
    // 00:30 UTC on Sep 1 is still Aug 31 in Toronto.
    expect(academicYear(new Date('2027-09-01T00:30:00Z'))).toBe('2026-27');
    expect(academicYear(new Date('2099-10-01T12:00:00Z'))).toBe('2099-00');
  });
});

describe('the club year steps', () => {
  it('run from the proposal form to the transition report', () => {
    expect(STEPS[0].key).toBe('proposal');
    expect(STEPS.at(-1)?.key).toBe('transition');
    expect(STEP_BY_KEY.budget.owner).toBe('VP Finance');
  });
  it('fall due in the right calendar year', () => {
    expect(stepDue(STEP_BY_KEY.proposal, '2026-27')).toBe('2026-09-30');
    expect(stepDue(STEP_BY_KEY.transition, '2026-27')).toBe('2027-05-15');
    expect(stepDue(STEP_BY_KEY.booking, '2026-27')).toBeNull();
  });
  it('link to the site pages', () => {
    expect(stepLink('page', 'fake club', null)?.href).toBe('/clubs/fake%20club/edit/');
    expect(stepLink('transition', 'fake-club', null)?.href).toBe('/clubs/fake-club/transition/');
    expect(stepLink('reimbursement', 'fake-club', null)).toBeNull();
    expect(stepLink('reimbursement', 'fake-club', 'https://forms.office.com/x')).toMatchObject({ href: 'https://forms.office.com/x', external: true });
    expect(stepLink('training', 'fake-club', null)).toBeNull();
  });
});

describe('dueState', () => {
  const today = '2026-12-21';
  it('flags overdue and this week, never for done tasks', () => {
    expect(dueState('2026-12-20', 'todo', today)).toBe('over');
    expect(dueState('2026-12-20', 'done', today)).toBe('later');
    expect(dueState('2026-12-21', 'doing', today)).toBe('soon');
    expect(dueState('2026-12-28', 'todo', today)).toBe('soon');
    expect(dueState('2026-12-29', 'todo', today)).toBe('later');
    expect(dueState(null, 'todo', today)).toBe('none');
  });
  it('shows the year only when it differs', () => {
    expect(formatDue('2026-10-31', today)).toMatch(/Oct\.? 31$/);
    expect(formatDue('2027-05-15', today)).toMatch(/2027/);
  });
});

describe('checkTask', () => {
  const base = { title: ' Book the room ', owner: ' VP Events ', due: '2027-01-10', notes: 'a\r\nb', link: '', status: 'doing' };
  it('tidies a good task', () => {
    expect(checkTask(base)).toEqual({ ok: true, value: { title: 'Book the room', owner: 'VP Events', due: '2027-01-10', notes: 'a\nb', link_url: null, status: 'doing', initiative: '' } });
  });
  it('refuses a blank task, a bad date and a non-web link', () => {
    const r = checkTask({ ...base, title: ' ', due: '2027-13-45x', link: 'javascript:alert(1)' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(3);
  });
  it("keeps a step's own title and falls back to To do", () => {
    const r = checkTask({ ...base, title: 'Renamed', status: 'nonsense' }, 'Club budget');
    expect(r.ok && r.value).toMatchObject({ title: 'Club budget', status: 'todo' });
  });
});

describe('checkBoardLink', () => {
  it('needs a name and a web link', () => {
    expect(checkBoardLink(' Drive ', ' https://drive.google.com/x ')).toEqual({ ok: true, value: { label: 'Drive', url: 'https://drive.google.com/x' } });
    expect(checkBoardLink('', 'ftp://x').ok).toBe(false);
  });
});

describe('sortTasks', () => {
  const t = (title: string, due: string | null, step: Task['step'] = null): Task => ({ id: title, step, title, owner: '', due, status: 'todo', notes: '', linkUrl: null, position: 0, initiative: '' });
  it('orders by due date, undated last, then timeline order', () => {
    const sorted = sortTasks([t('Undated', null), t('Booking', null, 'booking'), t('Later', '2027-02-01'), t('Budget', '2026-10-31', 'budget'), t('Page', '2026-10-31', 'page')]);
    expect(sorted.map((x) => x.title)).toEqual(['Budget', 'Page', 'Later', 'Booking', 'Undated']);
  });
});

describe('checkHelperEmail', () => {
  const none = { helpers: [] };
  it('accepts a Western email and normalises it', () => {
    expect(checkHelperEmail('  Sample.Helper@MEDS.uwo.ca ', none)).toEqual({ ok: true, value: 'sample.helper@meds.uwo.ca' });
    expect(checkHelperEmail('helper@uwo.ca', none)).toEqual({ ok: true, value: 'helper@uwo.ca' });
  });
  it('refuses a blank or non-Western email', () => {
    expect(checkHelperEmail('   ', none).ok).toBe(false);
    expect(checkHelperEmail('someone@gmail.com', none).ok).toBe(false);
    expect(checkHelperEmail('someone@fake.uwo.ca', none).ok).toBe(false);
  });
  it('refuses someone already a helper', () => {
    const r = checkHelperEmail('Helper@uwo.ca', { helpers: [{ email: 'helper@uwo.ca', addedAt: '' }] });
    expect(r).toEqual({ ok: false, errors: ['That person is already a helper.'] });
  });
  it('stops at the cap', () => {
    const helpers = Array.from({ length: MAX_HELPERS }, (_, i) => ({ email: `helper${i}@uwo.ca`, addedAt: '' }));
    expect(checkHelperEmail('one.more@uwo.ca', { helpers }).ok).toBe(false);
  });
});
