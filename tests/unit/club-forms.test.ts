import { describe, expect, it } from 'vitest';
import { academicYear, checkTransitionDoc, parseExecLines, parseProposal, parseTransition, slugFromName } from '../../src/lib/club-forms';

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};

describe('parseExecLines', () => {
  it('reads the sheet shape, the old Google Form shape and semicolons', () => {
    const { execs, bad } = parseExecLines('Sample One, one@meds.uwo.ca, London\nSample Two <Two@MEDS.uwo.ca> (W); Sample Three, three@meds.uwo.ca');
    expect(bad).toEqual([]);
    expect(execs).toEqual([
      { name: 'Sample One', email: 'one@meds.uwo.ca', campus: 'london' },
      { name: 'Sample Two', email: 'two@meds.uwo.ca', campus: 'windsor' },
      { name: 'Sample Three', email: 'three@meds.uwo.ca', campus: null },
    ]);
  });
  it('reports lines with no email or no name by number', () => {
    expect(parseExecLines('Sample One\n\none@meds.uwo.ca').bad).toEqual([1, 3]);
  });
});

const proposal = {
  name: 'Sample Interest Group', campus: 'both', execs: 'A Person, a@meds.uwo.ca, L\nB Person, b@meds.uwo.ca, W',
  mandate: 'Why.', planned_events: 'Talks.', edid: 'Accessible rooms.', collects_fees: 'no',
  short_description: 'A sample club.', mission: 'Welcome.', managers: 'A Person, a@meds.uwo.ca', policy_read: 'on',
};

describe('parseProposal', () => {
  it('accepts a complete proposal', () => {
    const { input, errors } = parseProposal(form(proposal));
    expect(errors).toEqual({});
    expect(input.execs).toHaveLength(2);
    expect(input.collects_fees).toBe(false);
  });
  it('needs two execs, fee details when fees are collected, the policy box and a short tagline', () => {
    const { errors } = parseProposal(form({ ...proposal, execs: 'A Person, a@meds.uwo.ca', collects_fees: 'yes', policy_read: '', short_description: 'x'.repeat(151) }));
    expect(Object.keys(errors).sort()).toEqual(['execs', 'fee_details', 'policy_read', 'short_description']);
  });
});

const transition = {
  continuing: 'yes', campus: 'london', current_execs: 'A Person, a@meds.uwo.ca, L', incoming_execs: 'C Person, c@meds.uwo.ca, L',
  maintainer: 'C Person, c@meds.uwo.ca', members: '25', has_advisor: 'no', events_held: '3',
  first_event: 'Talk, Oct 2', second_event: 'Workshop, Feb 5', allocated_budget: '$100', money_spent: '$80',
};

describe('parseTransition', () => {
  it('accepts a complete report', () => {
    const { input, errors } = parseTransition(form(transition));
    expect(errors).toEqual({});
    expect(input).toMatchObject({ continuing: true, members: 25, events_held: 3, maintainer_email: 'c@meds.uwo.ca' });
  });
  it('a club that is ending needs no incoming execs or webpage manager', () => {
    const { errors } = parseTransition(form({ ...transition, continuing: 'no', incoming_execs: '', maintainer: '' }));
    expect(errors).toEqual({});
  });
  it('needs the advisor name when there is one, and whole numbers', () => {
    const { errors } = parseTransition(form({ ...transition, has_advisor: 'yes', members: 'about 20', events_held: '11' }));
    expect(Object.keys(errors).sort()).toEqual(['advisor', 'events_held', 'members']);
  });
});

describe('helpers', () => {
  it('academic years start on September 1, Toronto time', () => {
    expect(academicYear(new Date('2026-08-31T12:00:00Z'))).toBe('2025-26');
    expect(academicYear(new Date('2026-09-01T12:00:00Z'))).toBe('2026-27');
    expect(academicYear(new Date('2027-05-20T12:00:00Z'))).toBe('2026-27');
  });
  it('makes web addresses from club names', () => {
    expect(slugFromName('Surgery Interest Group (SIG)')).toBe('surgery-interest-group-sig');
    expect(slugFromName('Arts & Médecine')).toBe('arts-and-medecine');
  });
  it('checks the transition document', () => {
    expect(checkTransitionDoc(null)).toMatch(/attach/);
    expect(checkTransitionDoc(new File(['x'], 'a.png', { type: 'image/png' }))).toMatch(/PDF or Word/);
    expect(checkTransitionDoc(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBeNull();
  });
});
