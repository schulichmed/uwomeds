import { describe, expect, it } from 'vitest';
import { seniorFirst } from '../../src/lib/council-mailboxes';

describe('seniorFirst', () => {
  it('puts Senior before Intermediate before Junior, where the role first appears', () => {
    const roles = ['President', 'VP Finance Jr', 'VP Finance', 'SGAAC Jr', 'Social Media Director', 'Tachycardia Junior Producer', 'Tachycardia Senior Producer', 'Tachycardia Intermediate Producer', 'SGAAC Senior'];
    expect(seniorFirst(roles, (r) => r)).toEqual([
      'President', 'VP Finance', 'VP Finance Jr', 'SGAAC Senior', 'SGAAC Jr', 'Social Media Director',
      'Tachycardia Senior Producer', 'Tachycardia Intermediate Producer', 'Tachycardia Junior Producer',
    ]);
  });
  it('leaves roles without a tier in place', () => {
    expect(seniorFirst(['VP EDI', 'IT Director', 'VP EDI'], (r) => r)).toEqual(['VP EDI', 'VP EDI', 'IT Director']);
  });
});
