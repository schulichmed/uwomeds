import { describe, expect, it } from 'vitest';
import {
  LIMITS, addResource, bylawWarnings, checkSpeech, electionDocPath, isUuid, parseElection, parseNomination, parsePosition, phase,
  repeatNominators, speechPath, utcToTorontoLocal, wordCount,
} from '../../src/lib/elections';
import { DEFAULT_RESOURCES, DEFAULT_RULES } from '../../src/data/elections';

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};
const at = (iso: string) => Date.parse(iso);
const E = {
  published: true,
  notice_at: null,
  recommend_open: null,
  recommend_close: null,
  nominations_open: '2027-09-01T13:00:00Z',
  nominations_close: '2027-09-08T03:59:00Z',
  platforms_due: '2027-09-12T03:59:00Z',
  voting_open: '2027-09-14T13:00:00Z',
  voting_close: '2027-09-16T03:59:00Z',
};

describe('wordCount', () => {
  it('counts runs of non-space, like the database', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('   \n ')).toBe(0);
    expect(wordCount('One two\n\nthree   four')).toBe(4);
  });
  it('limits match the notice', () => {
    expect(LIMITS.vp).toEqual({ words: 500, minutes: 3 });
    expect(LIMITS.other).toEqual({ words: 300, minutes: 2 });
  });
});

describe('phase', () => {
  it('before nominations open: nothing public, platforms open', () => {
    const p = phase(E, at('2027-08-30T12:00:00Z'));
    expect(p).toMatchObject({ nominationsOpen: false, namesPublic: false, candidatesPublic: false, platformsOpen: true });
  });
  it('while nominations are open: counts only', () => {
    const p = phase(E, at('2027-09-03T12:00:00Z'));
    expect(p).toMatchObject({ nominationsOpen: true, namesPublic: false, candidatesPublic: false });
  });
  it('after nominations close: names, but not platforms yet', () => {
    const p = phase(E, at('2027-09-09T12:00:00Z'));
    expect(p).toMatchObject({ nominationsOpen: false, namesPublic: true, candidatesPublic: false, platformsOpen: true });
  });
  it('after platforms are due: the candidates page, and no more changes', () => {
    const p = phase(E, at('2027-09-13T12:00:00Z'));
    expect(p).toMatchObject({ candidatesPublic: true, platformsOpen: false, votingOpen: false, canWithdraw: true });
    expect(phase(E, at('2027-09-15T12:00:00Z'))).toMatchObject({ votingOpen: true, canWithdraw: false });
  });
  it('an unpublished election opens nothing', () => {
    const p = phase({ ...E, published: false }, at('2027-09-13T12:00:00Z'));
    expect(p).toMatchObject({ nominationsOpen: false, namesPublic: false, candidatesPublic: false });
  });
  it('the deadline is exclusive', () => {
    expect(phase(E, at(E.nominations_close)).nominationsOpen).toBe(false);
    expect(phase(E, at(E.platforms_due)).platformsOpen).toBe(false);
  });
});

describe('parseElection', () => {
  const base = { title: 'Fall 2027 elections', nominations_open: '2027-09-01T09:00', nominations_close: '2027-09-07T23:59' };
  it('reads Toronto times as UTC', () => {
    const { row, errors } = parseElection(form(base));
    expect(errors).toEqual({});
    expect(row.nominations_open).toBe('2027-09-01T13:00:00.000Z');
    expect(row.nominations_close).toBe('2027-09-08T03:59:00.000Z');
    expect(row.platforms_due).toBeNull();
    expect(row.published).toBe(false);
  });
  it('needs a title, an https voting link and dates in order', () => {
    const { errors } = parseElection(form({ ...base, title: '', voting_url: 'http://example.com', nominations_close: '2027-08-01T00:00' }));
    expect(errors.title).toBeTruthy();
    expect(errors.voting_url).toBeTruthy();
    expect(errors.nominations_close).toBeTruthy();
  });
  it('refuses to publish without nomination dates', () => {
    expect(parseElection(form({ title: 'x', published: 'on' })).errors.nominations_close).toBeTruthy();
    expect(parseElection(form({ ...base, published: 'on' })).errors).toEqual({});
  });
  it('round-trips to the form value', () => {
    const { row } = parseElection(form(base));
    expect(utcToTorontoLocal(String(row.nominations_close))).toBe('2027-09-07T23:59');
    expect(utcToTorontoLocal('2027-01-15T17:00:00Z')).toBe('2027-01-15T12:00');
    expect(utcToTorontoLocal(null)).toBe('');
  });
});

describe('parsePosition and parseNomination', () => {
  it('a position needs a title and is "other" unless VP', () => {
    expect(parsePosition(form({ title: 'VP Finance Jr.', term: '2-year term', kind: 'vp' })).row).toMatchObject({ kind: 'vp', term: '2-year term' });
    expect(parsePosition(form({ title: 'IT Director', kind: 'sneaky' })).row.kind).toBe('other');
    expect(parsePosition(form({ title: ' ' })).errors.title).toBeTruthy();
  });
  it('a position can be President, Vice-President or other', () => {
    expect(parsePosition(form({ title: 'President', kind: 'president' })).row.kind).toBe('president');
  });
  it('a nomination needs a position, a name, a nominator, a seconder and the by-law box', () => {
    const ids = new Set(['p1']);
    const ok = {
      position: 'p1', candidate_name: ' Sample  Student ', bylaw: 'on',
      nominator_name: 'Sample Two', nominator_email: 'Student2@meds.uwo.ca', seconder_name: 'Sample Three', seconder_email: 'student3@uwo.ca',
    };
    expect(parseNomination(form(ok), ids, 'student1@meds.uwo.ca')).toEqual({
      input: {
        position: 'p1', name: 'Sample Student', nominator_name: 'Sample Two', nominator_email: 'student2@meds.uwo.ca',
        seconder_name: 'Sample Three', seconder_email: 'student3@uwo.ca',
      },
      errors: {},
    });
    const { errors } = parseNomination(form({ position: 'p2', candidate_name: '' }), ids);
    expect(Object.keys(errors).sort()).toEqual(['bylaw', 'candidate_name', 'nominator_email', 'nominator_name', 'position', 'seconder_email', 'seconder_name']);
  });
  it('nominator and seconder are two other students with Western emails', () => {
    const ids = new Set(['p1']);
    const base = { position: 'p1', candidate_name: 'Sample Student', bylaw: 'on', nominator_name: 'A', seconder_name: 'B' };
    const errs = (o: Record<string, string>) => parseNomination(form({ ...base, ...o }), ids, 'student1@meds.uwo.ca').errors;
    expect(errs({ nominator_email: 'student2@gmail.com', seconder_email: 'student3@uwo.ca' }).nominator_email).toBeTruthy();
    expect(errs({ nominator_email: 'student2@uwo.ca', seconder_email: 'student2@uwo.ca' }).seconder_email).toBeTruthy();
    expect(errs({ nominator_email: 'student1@meds.uwo.ca', seconder_email: 'student3@uwo.ca' }).nominator_email).toBeTruthy();
  });
});

describe('the By-law', () => {
  it('sets the limits: President 700/4, VP 500/3, others 300/2', () => {
    expect(LIMITS.president).toEqual({ words: 700, minutes: 4 });
    expect(DEFAULT_RULES).toContain('700 words');
    expect(DEFAULT_RULES).toContain('nominator and a seconder');
  });
  it('new elections start with the By-law, terms of reference and templates', () => {
    expect(DEFAULT_RESOURCES).toContain('/documents/elections/elections-bylaw.docx');
    expect(DEFAULT_RESOURCES).toContain('/documents/elections/terms-of-reference-fall-2025.docx');
    expect(DEFAULT_RESOURCES.match(/platform-template-/g)).toHaveLength(3);
  });
  it('warns when the timeline is shorter than the minimums', () => {
    const ok = {
      notice_at: '2027-09-01T12:00:00Z', recommend_open: '2027-09-01T12:00:00Z', recommend_close: '2027-09-08T12:00:00Z',
      nominations_open: '2027-09-08T12:00:00Z', nominations_close: '2027-09-10T12:00:00Z', platforms_due: '2027-09-10T18:00:00Z',
      voting_open: '2027-09-11T12:00:00Z', voting_close: '2027-09-13T12:00:00Z',
    };
    expect(bylawWarnings(ok)).toEqual([]);
    const short = bylawWarnings({ ...ok, notice_at: '2027-09-05T12:00:00Z', nominations_open: '2027-09-10T00:00:00Z', platforms_due: '2027-09-10T13:00:00Z', voting_close: '2027-09-12T12:00:00Z', recommend_close: '2027-09-10T00:00:00Z' });
    expect(short.map((w) => /8\.1\.\d|10\.3\.\d/.exec(w)?.[0])).toEqual(['8.1.1', '8.1.3', '8.1.4', '8.1.5', '10.3.4']);
    expect(bylawWarnings({})).toEqual([]);
  });
  it('flags a nominator backing two candidates for one position', () => {
    const n = (position_id: string, nominator_email: string, seconder_email: string, status: 'active' | 'withdrawn' = 'active') => ({ position_id, status, nominator_email, seconder_email });
    const r = repeatNominators([n('p1', 'a@uwo.ca', 'b@uwo.ca'), n('p1', 'A@uwo.ca', 'c@uwo.ca'), n('p2', 'b@uwo.ca', 'd@uwo.ca'), n('p1', 'd@uwo.ca', 'e@uwo.ca', 'withdrawn')]);
    expect([...r]).toEqual(['p1 a@uwo.ca']);
  });
  it('uploads documents under elections/ and adds them to Resources', () => {
    expect(electionDocPath('By-law 2027.pdf', 10, 0)).toEqual({ path: 'elections/by-law-2027-0.pdf', type: 'application/pdf' });
    expect(addResource('', 'By-law', 'https://x/y.pdf')).toBe('- [By-law](https://x/y.pdf)');
    expect(addResource('- [A](https://a)\n', 'B [new]', 'https://b')).toBe('- [A](https://a)\n- [B new](https://b)');
  });
});

describe('speeches', () => {
  it('accepts audio up to 25 MB only', () => {
    expect(checkSpeech({ size: 1000, type: 'audio/mpeg' })).toBeNull();
    expect(checkSpeech({ size: 1000, type: 'video/mp4' })).toBeTruthy();
    expect(checkSpeech({ size: 26 * 1024 * 1024, type: 'audio/mpeg' })).toBeTruthy();
    expect(checkSpeech(null)).toBeTruthy();
  });
  it('stores under the election and nomination, as the database expects', () => {
    const e = '11111111-1111-4111-8111-111111111111';
    const n = '22222222-2222-4222-8222-222222222222';
    expect(speechPath(e, n, 'audio/x-m4a', 5)).toBe(`${e}/${n}/speech-5.m4a`);
    expect(isUuid(n)).toBe(true);
    expect(isUuid('../x')).toBe(false);
  });
});
