import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRenewals, remindersDue } from '../../scripts/check-renewals.mjs';

const items = parseRenewals(readFileSync('docs/overview/renewals.yml', 'utf8'));
const day = (s: string) => new Date(`${s}T00:00:00Z`);
const names = (d: string) => remindersDue(items, day(d)).map((i: { name: string }) => i.name);

describe('check-renewals', () => {
  it('reads the renewals file', () => {
    expect(items.map((i: { name: string }) => i.name)).toEqual(['Elementor Pro renewal', 'Domain transfer to Cloudflare', 'Bluehost hosting lapse']);
    expect(items[0].cost_cad).toBe(96);
  });
  it('the domain transfer is due on 2027-05-01, and nothing on 2027-04-30', () => {
    expect(names('2027-05-01')).toEqual(['Domain transfer to Cloudflare']);
    expect(names('2027-04-30')).toEqual([]);
  });
  it('reminds from 30 days before the due date by default, until the due date', () => {
    expect(names('2029-04-19')).toEqual([]);
    expect(names('2029-04-20')).toEqual(['Bluehost hosting lapse']);
    expect(names('2029-05-20')).toEqual(['Bluehost hosting lapse']);
    expect(names('2029-05-21')).toEqual([]);
  });
  it('names the item with a bad date', () => {
    expect(() => remindersDue([{ name: 'Broken thing', due_on: '2027-02-30' }], day('2027-01-01'))).toThrow(/Broken thing/);
    expect(() => remindersDue([{ name: 'Other thing', due_on: 'soon' }], day('2027-01-01'))).toThrow(/Other thing/);
  });
});
