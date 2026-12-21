import { describe, expect, it } from 'vitest';
import { CATEGORIES_BY_SLUG, CLUB_CATEGORIES } from '../../src/data/club-categories';
import { CLUBS } from '../../src/data/clubs';
import { ARCHIVED_2026, CLUB_LIST_2026 } from '../../src/data/clubs-2026';

describe('club categories', () => {
  it('gives every club at least one category', () => {
    const missing = CLUBS.filter((c) => !CATEGORIES_BY_SLUG[c.slug]?.length).map((c) => c.slug);
    expect(missing).toEqual([]);
  });

  it('has no entries for clubs that no longer exist', () => {
    const slugs = new Set(CLUBS.map((c) => c.slug));
    expect(Object.keys(CATEGORIES_BY_SLUG).filter((s) => !slugs.has(s))).toEqual([]);
  });

  it('uses only the five club types', () => {
    const ids = new Set<string>(CLUB_CATEGORIES.map((c) => c.id));
    expect(Object.values(CATEGORIES_BY_SLUG).flat().filter((v) => !ids.has(v))).toEqual([]);
    expect(CLUB_CATEGORIES.map((c) => c.label)).toEqual([
      'Specialty Interest Group',
      'Teaching & Peer Support',
      'Community Outreach & Advocacy',
      'Athletics, Hobbies, and Personal Interests',
      'Spiritual, Cultural, & Language',
    ]);
  });

  it("gives this year's listed clubs their listed type", () => {
    for (const c of CLUB_LIST_2026.filter((x) => !x.isNew)) expect(CATEGORIES_BY_SLUG[c.slug]).toEqual([c.type]);
  });
});

describe("this year's club list", () => {
  const known = new Set(CLUBS.map((c) => c.slug));
  it('has unique, valid addresses', () => {
    const slugs = CLUB_LIST_2026.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.filter((s) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) || s.length > 80)).toEqual([]);
  });
  it('marks as new exactly the clubs not on the old site', () => {
    expect(CLUB_LIST_2026.filter((c) => c.isNew === known.has(c.slug)).map((c) => c.slug)).toEqual([]);
  });
  it('archives every old club that is not listed, and only those', () => {
    const listed = new Set(CLUB_LIST_2026.map((c) => c.slug));
    expect([...known].filter((s) => !listed.has(s)).sort()).toEqual([...ARCHIVED_2026].sort());
  });
});
