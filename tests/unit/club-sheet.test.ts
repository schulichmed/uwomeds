import { describe, expect, it } from 'vitest';
import { CLUB_CATEGORIES } from '../../src/data/club-categories';
import { isSheetLayout, parseSheet } from '../../src/lib/roster';

const clubs = [
  { id: 'c1', name: 'Fake Surgery Club', slug: 'fake-surgery-club' },
  { id: 'c2', name: "Women's Health Interest Group (WHIG)", slug: 'womens-health-interest-group' },
];
const HEAD = 'Club Name,Club Type,"Campus (B for Both, W for Windsor and L for London)","2026/27 Execs (name, email, campus)",Primary Exec Contact for editing webpage\n';
const parse = (body: string, allowed: string[] = []) => parseSheet(HEAD + body, clubs, CLUB_CATEGORIES, allowed);

describe('parseSheet', () => {
  it('recognises the council sheet, not the old layout', () => {
    expect(isSheetLayout(HEAD)).toBe(true);
    expect(isSheetLayout('club,name,email,role\n')).toBe(false);
    expect(isSheetLayout('club,exec_name,exec_email,role\n')).toBe(false);
  });

  it('reads execs one per line, the primary contact edits, type and campus update', () => {
    const r = parse('Fake Surgery Club,Specialty Interest Group,B,"Sample A, a@uwo.ca, L\nSample B, B@Meds.UWO.ca, W","Sample B"\n');
    expect(r.errors).toEqual([]);
    expect(r.clubs).toHaveLength(1);
    const c = r.clubs[0];
    expect(c.categories).toEqual(['specialty']);
    expect(c.campuses).toEqual(['london', 'windsor']);
    expect(c.editors).toEqual([{ name: 'Sample B', email: 'b@meds.uwo.ca' }]);
    expect(c.execs.map((e) => e.email)).toEqual(['b@meds.uwo.ca', 'a@uwo.ca']);
    expect(r.noEditor).toEqual([]);
  });

  it('accepts semicolons, curly quotes in club names, a primary contact by email, and W or L', () => {
    const r = parse('Women’s Health Interest Group (WHIG),Community Outreach & Advocacy,W,"Sample A, a@uwo.ca, W; Sample C, c@uwo.ca, W",c@uwo.ca\n');
    expect(r.errors).toEqual([]);
    expect(r.clubs[0]).toMatchObject({ clubId: 'c2', campuses: ['windsor'], categories: ['outreach'] });
    expect(r.clubs[0].editors.map((e) => e.email)).toEqual(['c@uwo.ca']);
  });

  it('merges a club spread over rows, and a blank club name continues the club above', () => {
    const r = parse('Fake Surgery Club,,L,"Sample A, a@uwo.ca, L",\n,,,"Sample B, b@uwo.ca, L","Sample A"\nFake Surgery Club,,,"Sample C, c@uwo.ca, L",\n');
    expect(r.errors).toEqual([]);
    expect(r.clubs[0].execs.map((e) => e.email)).toEqual(['a@uwo.ca', 'b@uwo.ca', 'c@uwo.ca']);
    expect(r.clubs[0].categories).toBeNull();
  });

  it('adds a primary contact who is not in the execs column when they have a name and email', () => {
    const r = parse('Fake Surgery Club,,,"Sample A, a@uwo.ca, L","Sample Z, z@uwo.ca"\n');
    expect(r.errors).toEqual([]);
    expect(r.clubs[0].execs.map((e) => e.email)).toEqual(['z@uwo.ca', 'a@uwo.ca']);
  });

  it('lists clubs with no primary contact', () => {
    expect(parse('Fake Surgery Club,,,"Sample A, a@uwo.ca, L",\n').noEditor).toEqual(['Fake Surgery Club']);
  });

  it('reports mistakes by line without naming anyone', () => {
    const r = parse(
      'Nope Club,,,,\nFake Surgery Club,Sports,X,"Sample A, a@gmail.com, L\nNo Email Person, L","Sample Q"\n',
    );
    const msgs = r.errors.map((e) => e.message);
    expect(msgs).toContain("Line 2: club 'Nope Club' not found");
    expect(msgs).toContain("Line 3: club type 'Sports' isn't one of the five types");
    expect(msgs).toContain('Line 3: campus must be B, W or L');
    expect(msgs.some((m) => m.includes('exec 1') && m.includes('Western address'))).toBe(true);
    expect(msgs.some((m) => m.includes('exec 2') && m.includes('no email'))).toBe(true);
    expect(msgs.some((m) => m.includes("primary contact for Fake Surgery Club isn't in the execs column"))).toBe(true);
    expect(msgs.join(' ')).not.toMatch(/gmail|Sample/);
  });

  it('accepts an approved outside email', () => {
    expect(parse('Fake Surgery Club,,,"Sample A, a@gmail.com, L","Sample A"\n', ['a@gmail.com']).errors).toEqual([]);
  });

  it('needs its columns', () => {
    expect(parseSheet('Club Name,Club Type\n', clubs, CLUB_CATEGORIES).errors[0].message).toMatch(/first line must name/);
  });
});
