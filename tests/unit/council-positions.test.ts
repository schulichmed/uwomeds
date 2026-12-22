/** Council position pages (2026-12-22): grouping members by mailbox, who may edit, and the
 *  two texts. The database enforces editing; see
 *  supabase/tests/24_council_positions.sql. */
import { describe, expect, it } from 'vitest';
import { checkData } from '../../src/lib/content';
import { COUNCIL_MAILBOXES } from '../../src/lib/council-mailboxes';
import { canEditPosition, membersFor, positionFor } from '../../src/lib/council-positions';

const member = (role: string) => ({ data: { name: `Sample ${role}`, role } });

describe('position pages', () => {
  it('groups Senior and Junior on one page', () => {
    const list = [member('VP External Senior'), member('VP Finance'), member('VP External Junior'), member('Social Media Director')];
    expect(membersFor(list, 'hippo.external@uwo.ca').map((m) => m.data.role)).toEqual(['VP External Senior', 'VP External Junior']);
    expect(positionFor('VP External Junior', COUNCIL_MAILBOXES)?.slug).toBe('vp-external');
  });

  it('leaves members with no mailbox as plain cards', () => {
    expect(positionFor('Social Media Director', COUNCIL_MAILBOXES)).toBeNull();
    expect(positionFor('SGAAC Senior', COUNCIL_MAILBOXES)).toBeNull();
  });

  it('every slug is a plain address', () => {
    for (const m of COUNCIL_MAILBOXES) expect(m.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
});

describe('canEditPosition', () => {
  const as = (email: string | null, roles: string[] = ['student']) =>
    ({ user: email ? { id: 'x', email } : null, roles } as Pick<App.Locals, 'user' | 'roles'>);

  it('the position mailbox edits its own page only', () => {
    expect(canEditPosition(as('hippo.external@uwo.ca'), 'hippo.external@uwo.ca')).toBe(true);
    expect(canEditPosition(as('Hippo.External@uwo.ca'), 'hippo.external@uwo.ca')).toBe(true);
    expect(canEditPosition(as('hippo.external@uwo.ca'), 'hippo.ghl@uwo.ca')).toBe(false);
  });

  it('page editors and the IT Director edit any page', () => {
    expect(canEditPosition(as('editor@meds.uwo.ca', ['page_editor']), 'hippo.ghl@uwo.ca')).toBe(true);
    expect(canEditPosition(as('admin@uwo.ca', ['site_admin']), 'hippo.ghl@uwo.ca')).toBe(true);
  });

  it('students, signed-out visitors and blocked accounts do not', () => {
    expect(canEditPosition(as('student1@meds.uwo.ca'), 'hippo.ghl@uwo.ca')).toBe(false);
    expect(canEditPosition(as(null, []), 'hippo.ghl@uwo.ca')).toBe(false);
    expect(canEditPosition(as('hippo.ghl@uwo.ca', []), 'hippo.ghl@uwo.ca')).toBe(false);
  });
});

describe('position content', () => {
  it('keeps the two texts, either one optional', () => {
    expect(checkData('position', { about_md: ' Hi ', involved_md: '' })).toEqual({ about_md: 'Hi', involved_md: undefined });
    expect(checkData('position', {})).toEqual({ about_md: undefined, involved_md: undefined });
  });
});
