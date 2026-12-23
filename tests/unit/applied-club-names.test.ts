import { describe, expect, it } from 'vitest';
import { appliedClubNames } from '../../src/lib/club-forms';

describe('appliedClubNames', () => {
  it('names each club once, sorted, and skips unknown clubs', () => {
    const names = new Map([['a', 'Zebra Club'], ['b', 'Alpha Club']]);
    expect(appliedClubNames([{ club_id: 'a' }, { club_id: 'b' }, { club_id: 'a' }, { club_id: 'x' }], names)).toEqual(['Alpha Club', 'Zebra Club']);
  });
  it('is empty when nothing was applied', () => {
    expect(appliedClubNames([], new Map())).toEqual([]);
  });
});
