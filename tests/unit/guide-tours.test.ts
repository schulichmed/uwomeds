import { describe, expect, it } from 'vitest';
import { AREA_LABEL, TOURS, pageMatches, tourStart, toursFor } from '../../src/data/guide-tours';
import { GUIDE_ORDER, guideAreas } from '../../src/lib/guide';
import type { AppRole } from '../../src/lib/auth';

describe('guide tours', () => {
  it('match pages with * for one part of the path, ignoring the query', () => {
    expect(pageMatches('/admin/people/', '/admin/people/')).toBe(true);
    expect(pageMatches('/admin/people/', '/admin/people/?q=a')).toBe(true);
    expect(pageMatches('/admin/people/', '/admin/')).toBe(false);
    expect(pageMatches('/admin/bookings/*', '/admin/bookings/12/')).toBe(true);
    expect(pageMatches('/admin/bookings/*', '/admin/bookings/')).toBe(false);
    expect(pageMatches('/clubs/*/dashboard/', '/clubs/fake-surgery/dashboard/')).toBe(true);
    expect(pageMatches('/clubs/*/dashboard/', '/clubs/fake-surgery/')).toBe(false);
  });

  it('each have a unique id, a start page and short plain tips', () => {
    expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length);
    for (const t of TOURS) {
      expect(t.steps.length).toBeGreaterThan(0);
      expect(tourStart(t), t.id).toMatch(/^\/.*\/$/);
      for (const s of t.steps) {
        expect(s.tip, t.id).not.toMatch(/\u2014/);
        expect(s.tip.length, t.id).toBeLessThanOrEqual(100);
      }
    }
  });

  it('cover every area the guide shows', () => {
    for (const a of [...GUIDE_ORDER, 'clubPrimary', 'students'] as const) {
      expect(toursFor(a).length, a).toBeGreaterThan(0);
      expect(AREA_LABEL[a]).toBeTruthy();
    }
  });

  it('show each role only its own areas', () => {
    const as = (...roles: AppRole[]) => (...r: AppRole[]) => r.some((x) => roles.includes(x));
    const finance = guideAreas(as('finance_admin'));
    expect(finance.budgets).toBe(true);
    expect(finance.records).toBe(true);
    expect(finance.elections).toBe(false);
    expect(finance.it).toBe(false);
    const exec = guideAreas(as(), 2, 0);
    expect(Object.entries(exec).filter(([, v]) => v).map(([k]) => k)).toEqual(['clubs']);
    expect(guideAreas(as(), 1, 1).clubPrimary).toBe(true);
  });
});
