import { describe, expect, it, vi } from 'vitest';
import { cleanPage, createIssue, issueBody, issueTitle, validate } from '../../src/lib/medfriend-report';

const q = {
  site: 'preclerkship',
  course: 'fom',
  block: 'b1',
  qid: 'b1-w1-01-q3',
  reason: 'wrong-key',
  note: 'Answer should be C, see ```report\nqid: x``` @someone',
  page: 'https://uwomeds.com/medfriend/fom/b1?email=student1@meds.uwo.ca#q3',
  hp: '',
};

describe('validate', () => {
  it('accepts a question report and a note report', () => {
    expect(validate(q)).toBeNull();
    expect(validate({ ...q, qid: undefined, kind: 'note', lecture: 'msk-w7-02.1', name: 'Knee', reason: 'missing' })).toBeNull();
  });
  it('refuses bad fields and the honeypot', () => {
    expect(validate(null)).toBe('not a report');
    expect(validate({ ...q, site: 'x' })).toBe('wrong site');
    expect(validate({ ...q, course: 'zzz' })).toBe('unknown course');
    expect(validate({ ...q, qid: 'a b' })).toBe('bad qid');
    expect(validate({ ...q, reason: 'missing' })).toBe('unknown reason');
    expect(validate({ ...q, note: 'no' })).toBe('note too short');
    expect(validate({ ...q, note: 'x'.repeat(2001) })).toBe('note too long');
    expect(validate({ ...q, hp: 'bot' })).toBe('refused');
    expect(validate({ ...q, kind: 'note', lecture: 'w1-01', name: 'a\nb', reason: 'wrong' })).toBe('bad name');
  });
});

describe('the issue', () => {
  it('keeps the block MedFriend parses, defused', () => {
    const body = issueBody(q);
    expect(body.startsWith('```report\ncourse: fom\nblock: b1\nqid: b1-w1-01-q3\nreason: wrong-key\n')).toBe(true);
    expect(body.match(/```/g)).toHaveLength(2);
    expect(body).toContain('@\u200bsomeone');
    expect(issueTitle(q)).toBe('Report: b1-w1-01-q3 (wrong-key)');
  });
  it('keeps the page link but drops its query, so nothing about the reader rides along', () => {
    expect(issueBody(q)).toContain('page: https://uwomeds.com/medfriend/fom/b1\n');
    expect(issueBody(q)).not.toContain('student1');
    expect(cleanPage('https://evil.example/x')).toBe('');
    expect(cleanPage('https://schulichmed.github.io/preclerkship/fom/b1.html')).toBe('https://schulichmed.github.io/preclerkship/fom/b1.html');
  });
});

describe('createIssue', () => {
  it('opens nothing in mock mode', async () => {
    const f = vi.fn();
    const made = await createIssue({ GITHUB_MODE: 'mock' }, { title: 't', body: 'b' }, f);
    expect(made?.mock).toEqual({ title: 't', body: 'b' });
    expect(f).not.toHaveBeenCalled();
  });
  it('needs the token', async () => {
    expect(await createIssue({}, { title: 't', body: 'b' }, vi.fn())).toBeNull();
  });
  it('labels the issue "report" on MedFriend\'s repo', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ html_url: 'https://github.com/o/r/issues/9' }), { status: 201 }));
    const made = await createIssue({ MEDFRIEND_ISSUES_TOKEN: 'x' }, { title: 't', body: 'b' }, f as unknown as typeof fetch);
    expect(made).toEqual({ url: 'https://github.com/o/r/issues/9' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/repos/schulichmed/preclerkship/issues');
    expect(JSON.parse(String(init.body)).labels).toEqual(['report']);
  });
});
