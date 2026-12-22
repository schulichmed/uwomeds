import { describe, expect, it } from 'vitest';
import {
  LIMITS, checkSpeech, isUuid, parseElection, parseNomination, parsePosition, phase, speechPath, utcToTorontoLocal, wordCount,
} from '../../src/lib/elections';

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
  it('a nomination needs a position from this election, a name and the by-law box', () => {
    const ids = new Set(['p1']);
    expect(parseNomination(form({ position: 'p1', candidate_name: ' Sample  Student ', bylaw: 'on' }), ids)).toEqual({ position: 'p1', name: 'Sample Student', errors: {} });
    const { errors } = parseNomination(form({ position: 'p2', candidate_name: '' }), ids);
    expect(Object.keys(errors).sort()).toEqual(['bylaw', 'candidate_name', 'position']);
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
