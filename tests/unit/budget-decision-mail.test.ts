import { describe, expect, it } from 'vitest';
import { budgetDecisionMail } from '../../src/lib/budget-admin';

const before = {
  status: 'submitted', allocated: null, submitter_email: 'pres@uwo.ca',
  execs: [{ name: 'A', email: 'pres@uwo.ca' }, { name: 'B', email: 'vp@uwo.ca' }],
  clubs: { name: 'Fake Club', slug: 'fake-club' },
};

describe('budgetDecisionMail', () => {
  it('tells the sender and execs the allocation', () => {
    const m = budgetDecisionMail(before, 'allocated', 450, 'https://uwomeds.com');
    expect(m?.to).toEqual(['pres@uwo.ca']);
    expect(m?.cc).toEqual(['pres@uwo.ca', 'vp@uwo.ca']);
    expect(m?.text).toContain('$450');
    expect(m?.text).toContain('https://uwomeds.com/clubs/fake-club/budget/');
  });
  it('says when a budget is not funded or reopened', () => {
    expect(budgetDecisionMail(before, 'declined', null, 'o')?.text).toContain('not to fund');
    expect(budgetDecisionMail(before, 'draft', null, 'o')?.text).toContain('opened');
  });
  it('stays quiet when nothing changed or the budget is put back to undecided', () => {
    expect(budgetDecisionMail({ ...before, status: 'allocated', allocated: '450.00' }, 'allocated', 450, 'o')).toBeNull();
    expect(budgetDecisionMail({ ...before, status: 'allocated', allocated: 450 }, 'submitted', null, 'o')).toBeNull();
    expect(budgetDecisionMail(null, 'allocated', 1, 'o')).toBeNull();
  });
  it('mails again when the amount changes', () => {
    expect(budgetDecisionMail({ ...before, status: 'allocated', allocated: 400 }, 'allocated', 450, 'o')).not.toBeNull();
  });
});
