import { describe, expect, it } from 'vitest';
import { parseRoster, rosterDiff, slugify } from '../../src/lib/roster';

const clubs = [
  { id: 'c1', name: 'Fake Surgery Club', slug: 'fake-surgery-club' },
  { id: 'c2', name: 'Fake Peds Club', slug: 'fake-peds-club' },
];

describe('parseRoster', () => {
  it('reads a valid 3-row CSV', () => {
    const csv = 'club,name,email,role\nFake Surgery Club,Sample A,a@meds.uwo.ca,President\nfake-peds-club,Sample B,b@uwo.ca,VP\nfake surgery club,Sample C,c@meds.uwo.ca,Treasurer\n';
    const { rows, errors } = parseRoster(csv, clubs);
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.clubId)).toEqual(['c1', 'c2', 'c1']);
  });

  it('names an unknown club with its line', () => {
    const { errors } = parseRoster('club,name,email,role\nNope Club,Sample,a@meds.uwo.ca,President', clubs);
    expect(errors.map((e) => e.message)).toEqual(["Line 2: club 'Nope Club' not found"]);
  });

  it('refuses a gmail address and accepts @uwo.ca', () => {
    const { rows, errors } = parseRoster('club,name,email,role\nFake Peds Club,A,a@gmail.com,P\nFake Peds Club,B,b@uwo.ca,P', clubs);
    expect(errors.map((e) => e.message)).toEqual(['Line 2: email must be a Western address (@uwo.ca or @meds.uwo.ca)']);
    expect(rows.map((r) => r.email)).toEqual(['b@uwo.ca']);
  });

  it('accepts an approved outside email', () => {
    const { errors } = parseRoster('club,name,email,role\nFake Peds Club,A,guest@example.org,P', clubs, ['Guest@example.org']);
    expect(errors).toEqual([]);
  });

  it('normalises emails', () => {
    const { rows } = parseRoster('club,name,email,role\nFake Peds Club,A, Student1@MEDS.uwo.ca ,P', clubs);
    expect(rows[0].email).toBe('student1@meds.uwo.ca');
  });

  it('flags a duplicate exec for the same club', () => {
    const { errors } = parseRoster('club,name,email,role\nFake Peds Club,A,a@uwo.ca,P\nFake Peds Club,A again,A@uwo.ca,VP', clubs);
    expect(errors.map((e) => e.message)).toEqual(['Line 3: duplicate exec for this club']);
  });

  it('takes the header in any case and order, and the plan\'s column names', () => {
    const { rows, errors } = parseRoster('ROLE,Exec_Email,Club,Exec_Name\nPresident,a@uwo.ca,Fake Peds Club,Sample A', clubs);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ name: 'Sample A', email: 'a@uwo.ca', role: 'President' });
  });

  it('parses an Excel export with a BOM, CRLF and quoted commas', () => {
    const csv = '\uFEFFclub,name,email,role\r\n"Fake Surgery Club","Last, First",a@meds.uwo.ca,"Co-President"\r\n';
    const { rows, errors } = parseRoster(csv, clubs);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ name: 'Last, First', role: 'Co-President' });
  });

  it('counts lines past a quoted line break correctly', () => {
    const { errors } = parseRoster('club,name,email,role\nFake Peds Club,"Two\nLines",a@uwo.ca,P\nNope,B,b@uwo.ca,P', clubs);
    expect(errors.map((e) => e.message)).toEqual(["Line 4: club 'Nope' not found"]);
  });

  it('needs the columns', () => {
    const { errors } = parseRoster('who,what\nx,y', clubs);
    expect(errors[0].message).toMatch(/must name the columns/);
  });
});

describe('rosterDiff', () => {
  it('counts added, removed and unchanged', () => {
    const before = [{ clubId: 'c1', email: 'a@uwo.ca' }, { clubId: 'c1', email: 'b@uwo.ca' }];
    const after = [{ clubId: 'c1', email: 'b@uwo.ca' }, { clubId: 'c2', email: 'c@uwo.ca' }];
    expect(rosterDiff(before, after)).toEqual({ added: 1, removed: 1, unchanged: 1 });
  });
});

describe('slugify', () => {
  it('makes a club address', () => {
    expect(slugify('Fake New Club')).toBe('fake-new-club');
    expect(slugify('  Schulich Eats & Reviews! ')).toBe('schulich-eats-and-reviews');
    expect(slugify('Médecins')).toBe('medecins');
  });
});
