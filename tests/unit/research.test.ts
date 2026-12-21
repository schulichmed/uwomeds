import { describe, expect, it } from 'vitest';
import { hashToken, isTokenShape, newManageToken, parseResearch, readFilters, visibleStudies } from '../../src/lib/research';

const form = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
  return f;
};
const base = { title: 'Sleep study', description: 'About sleep.', participation: 'online', contact_name: 'Sample Researcher', contact_email: 'Researcher@Example.com' };
const TODAY = '2027-01-15';

describe('parseResearch', () => {
  it('accepts a complete online study and tidies the email', () => {
    const { input, errors } = parseResearch(form(base), TODAY);
    expect(errors).toEqual({});
    expect(input.contact_email).toBe('researcher@example.com');
    expect(input.campuses).toEqual([]);
  });
  it('refuses a missing title or contact email', () => {
    expect(parseResearch(form({ ...base, title: '' }), TODAY).errors.title).toBeTruthy();
    expect(parseResearch(form({ ...base, contact_email: 'nope' }), TODAY).errors.contact_email).toBeTruthy();
  });
  it('refuses a non-http link and a past deadline', () => {
    expect(parseResearch(form({ ...base, link: 'javascript:alert(1)' }), TODAY).errors.link).toBeTruthy();
    expect(parseResearch(form({ ...base, deadline: '2027-01-14' }), TODAY).errors.deadline).toBeTruthy();
    expect(parseResearch(form({ ...base, deadline: '2027-01-15' }), TODAY).errors.deadline).toBeUndefined();
  });
  it('needs a campus for in person, and drops campuses for online', () => {
    expect(parseResearch(form({ ...base, participation: 'in_person' }), TODAY).errors.campuses).toBeTruthy();
    expect(parseResearch(form({ ...base, participation: 'both', campuses: ['windsor', 'mars'] }), TODAY).input.campuses).toEqual(['windsor']);
    expect(parseResearch(form({ ...base, campuses: ['london'] }), TODAY).input.campuses).toEqual([]);
  });
});

describe('visibleStudies', () => {
  const s = (title: string, o: Partial<{ status: string; deadline: string | null; participation: string; campuses: string[]; compensated: boolean }>) =>
    ({ title, status: 'approved', deadline: null, participation: 'online', campuses: [], compensated: false, ...o }) as never;
  const rows = [
    s('No deadline', {}),
    s('Later', { deadline: '2027-03-01', participation: 'in_person', campuses: ['london'], compensated: true }),
    s('Soon', { deadline: '2027-01-20', participation: 'both', campuses: ['windsor'] }),
    s('Expired', { deadline: '2027-01-14' }),
    s('Pending', { status: 'pending' }),
  ];
  const titles = (xs: { title: string }[]) => xs.map((x) => x.title);
  it('sorts by deadline, no deadline last, and hides expired and pending', () => {
    expect(titles(visibleStudies(rows, {}, TODAY))).toEqual(['Soon', 'Later', 'No deadline']);
  });
  it('filters by campus, participation and pay', () => {
    expect(titles(visibleStudies(rows, { campus: 'windsor' }, TODAY))).toEqual(['Soon']);
    expect(titles(visibleStudies(rows, { mode: 'online' }, TODAY))).toEqual(['Soon', 'No deadline']);
    expect(titles(visibleStudies(rows, { paid: true }, TODAY))).toEqual(['Later']);
  });
  it('reads filters from the address', () => {
    expect(readFilters(new URLSearchParams('campus=london&mode=online&paid=1'))).toEqual({ campus: 'london', mode: 'online', paid: true });
    expect(readFilters(new URLSearchParams('campus=mars'))).toEqual({ campus: undefined, mode: undefined, paid: undefined });
  });
});

describe('manage token', () => {
  it('is long, url-safe, and stored only as a hash', async () => {
    const { token, hash } = await newManageToken();
    expect(isTokenShape(token)).toBe(true);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashToken(token)).toBe(hash);
  });
});
