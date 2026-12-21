import { describe, expect, it } from 'vitest';
import { checkClubUpdate, checkLogo, clubUpdateFromForm, type ClubUpdate } from '../../src/lib/clubs';

const valid: ClubUpdate = {
  description: 'We teach suturing.',
  announcements: '',
  clubEmail: '',
  campuses: ['london'],
  categories: ['specialty'],
  links: ['https://www.instagram.com/fakeclub/', ''],
  execs: [
    { name: 'Sample President', role: 'President', email: 'student1@meds.uwo.ca', showEmail: true },
    { name: '', role: '', email: '', showEmail: false },
  ],
};

describe('checkClubUpdate', () => {
  it('accepts a valid edit and drops blank rows', () => {
    const r = checkClubUpdate(valid);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.links).toEqual(['https://www.instagram.com/fakeclub/']);
      expect(r.value.execs).toHaveLength(1);
    }
  });

  it('rejects a javascript: link', () => {
    const r = checkClubUpdate({ ...valid, links: ['javascript:alert(1)'] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(' ')).toMatch(/isn't a web link/);
  });

  it('rejects a 5001-character description', () => {
    const r = checkClubUpdate({ ...valid, description: 'a'.repeat(5001) });
    expect(r.ok).toBe(false);
  });

  it('rejects 7 social links', () => {
    const links = Array.from({ length: 7 }, (_, i) => `https://example.com/${i}`);
    const r = checkClubUpdate({ ...valid, links });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toContain('Add at most 6 social links.');
  });

  it('rejects more than 30 execs', () => {
    const execs = Array.from({ length: 31 }, (_, i) => ({ name: `Exec ${i}`, role: '', email: '', showEmail: false }));
    expect(checkClubUpdate({ ...valid, execs }).ok).toBe(false);
  });

  it('needs a campus, a category and an exec name', () => {
    const r = checkClubUpdate({ ...valid, campuses: [], categories: [], execs: [{ name: '', role: 'Treasurer', email: '', showEmail: false }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(3);
  });

  it("can't show an email that isn't there", () => {
    const r = checkClubUpdate({ ...valid, execs: [{ name: 'Sample', role: '', email: '', showEmail: true }] });
    expect(r.ok).toBe(false);
  });
});

describe('clubUpdateFromForm', () => {
  it('reads exec rows by key, including rows added in the browser', () => {
    const f = new FormData();
    f.append('description', 'Hi');
    f.append('campus', 'windsor');
    f.append('category', 'outreach');
    f.append('link', 'https://www.tiktok.com/@fakeclub');
    for (const [k, name, show] of [['0', 'First', true], ['1000', 'Added', false]] as const) {
      f.append('exec_key', k);
      f.append(`exec_name_${k}`, name);
      f.append(`exec_role_${k}`, 'Role');
      f.append(`exec_email_${k}`, '');
      if (show) f.append(`exec_show_${k}`, 'on');
    }
    f.append('exec_key', '../etc');
    const u = clubUpdateFromForm(f);
    expect(u.campuses).toEqual(['windsor']);
    expect(u.links).toEqual(['https://www.tiktok.com/@fakeclub']);
    expect(u.execs.map((e) => [e.name, e.showEmail])).toEqual([['First', true], ['Added', false]]);
  });
});

describe('checkLogo', () => {
  it('takes a small PNG and refuses big or other files', () => {
    expect(checkLogo(new File([new Uint8Array(10)], 'logo.png', { type: 'image/png' }))).toBeNull();
    expect(checkLogo(new File([new Uint8Array(10)], 'logo.svg', { type: 'image/svg+xml' }))).toMatch(/PNG, JPG or WebP/);
    expect(checkLogo(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))).toMatch(/2 MB/);
    expect(checkLogo(null)).toBeNull();
  });
});
