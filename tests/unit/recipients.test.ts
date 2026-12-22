import { describe, expect, it } from 'vitest';
import { emptyBookingLists, resolveRecipients, type RecipientRow } from '../../src/lib/recipients';

const rows: RecipientRow[] = [
  { list: 'booking_london', email: 'london@uwo.ca' },
  { list: 'booking_london', email: 'shared@uwo.ca' },
  { list: 'booking_windsor', email: 'windsor@uwindsor.ca' },
  { list: 'booking_windsor', email: 'Shared@uwo.ca' },
  { list: 'contact', email: 'contact@uwo.ca' },
];

describe('resolveRecipients', () => {
  it('london gets only the London list', () => {
    expect(resolveRecipients(rows, 'london')).toEqual({ to: ['london@uwo.ca', 'shared@uwo.ca'], missing: false });
  });
  it('both, with overlapping lists, gets each address once', () => {
    const { to, missing } = resolveRecipients(rows, 'both');
    expect(to.sort()).toEqual(['london@uwo.ca', 'shared@uwo.ca', 'windsor@uwindsor.ca']);
    expect(missing).toBe(false);
  });
  it('windsor with an empty list gets nothing and missing (never the IT Director)', () => {
    const r = resolveRecipients(rows.filter((x) => x.list !== 'booking_windsor'), 'windsor');
    expect(r).toEqual({ to: [], missing: true });
    expect(r.to).not.toContain('hippoit@uwo.ca');
  });
  it('never uses other lists', () => {
    expect(resolveRecipients([{ list: 'contact', email: 'contact@uwo.ca' }], 'both')).toEqual({ to: [], missing: true });
  });
});

describe('emptyBookingLists', () => {
  it('names the booking lists with no address', () => {
    expect(emptyBookingLists(rows)).toEqual([]);
    expect(emptyBookingLists([{ list: 'booking_london', email: 'a@uwo.ca' }])).toEqual(['booking_windsor']);
    expect(emptyBookingLists([])).toEqual(['booking_london', 'booking_windsor']);
  });
});
