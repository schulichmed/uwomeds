import { describe, expect, it } from 'vitest';
import { COUNCIL_MAILBOXES } from '../../src/data/council-mailboxes';
import {
  groupHits, liveEntries, mergeByUrl, normalize, plainText, queryWords, scoreEntry, search, snippet, staticEntries, type SearchEntry,
} from '../../src/lib/search';

const fixed = staticEntries(COUNCIL_MAILBOXES);
const titles = (q: string, entries: SearchEntry[] = fixed) => search(entries, q).map((h) => h.title);

describe('normalize and queryWords', () => {
  it('lowercases, drops accents and punctuation', () => {
    expect(normalize('Équité, Diversity & Inclusion!')).toBe('equite diversity inclusion');
  });
  it('keeps each word once, at most eight', () => {
    expect(queryWords('Wellness wellness  club')).toEqual(['wellness', 'club']);
    expect(queryWords('a b c d e f g h i j')).toHaveLength(8);
    expect(queryWords('   ')).toEqual([]);
  });
});

describe('matching', () => {
  it('finds menu pages, help and elections by name', () => {
    expect(titles('elections')[0]).toBe('Elections');
    expect(titles('elections')).toContain('Help: Elections');
    expect(titles('wellness')[0]).toBe('Wellness');
    expect(titles('dental')).toContain('Health and Dental Plan');
  });

  it('finds council positions, by prefix too', () => {
    expect(titles('president')[0]).toBe('President');
    expect(titles('vp fin')).toEqual(['VP Finance']);
    expect(search(fixed, 'president')[0].url).toBe('/council/president/');
  });

  it('needs every word', () => {
    expect(titles('wellness zzzz')).toEqual([]);
  });

  it('ranks a title match above a match in the text', () => {
    const entries: SearchEntry[] = [
      { kind: 'club', title: 'Fake Peds Club', url: '/clubs/fake-peds-club/', text: 'We also run surgery skills nights.' },
      { kind: 'club', title: 'Fake Surgery Club', url: '/clubs/fake-surgery-club/', text: 'A fake club.' },
    ];
    expect(titles('surgery', entries)).toEqual(['Fake Surgery Club', 'Fake Peds Club']);
  });

  it('never returns MedFriend, by address or by word', () => {
    const entries: SearchEntry[] = [
      { kind: 'page', title: 'MedFriend', url: '/medfriend/' },
      { kind: 'page', title: 'Progress', url: '/medfriend-carry-over/' },
      { kind: 'page', title: 'Academic', url: '/academic/', text: 'See MedFriend for study tools.' },
    ];
    expect(titles('medfriend', [...fixed, ...entries])).toEqual([]);
    expect(titles('progress', entries)).toEqual([]);
    expect(fixed.some((e) => /medfriend/i.test(e.url))).toBe(false);
  });

  it('scores 0 for an empty query', () => {
    expect(scoreEntry(fixed[0], [])).toBe(0);
  });
});

describe('merging and grouping', () => {
  it('merges entries for the same address, keeping the first title', () => {
    const merged = mergeByUrl([
      { kind: 'page', title: 'Wellness', url: '/wellness/' },
      { kind: 'page', title: 'Wellness Resource Hub', url: '/wellness/', text: 'Learner mistreatment reporting.' },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].title).toBe('Wellness');
    expect(titles('mistreatment', merged)).toEqual(['Wellness']);
  });

  it('keeps entries with their own key apart', () => {
    const merged = mergeByUrl([
      { kind: 'council', title: 'President', url: '/council/president/' },
      { kind: 'council', title: 'Sample Person', url: '/council/president/', key: 'member:member-1' },
    ]);
    expect(merged).toHaveLength(2);
  });

  it('groups hits by kind in a fixed order', () => {
    const groups = groupHits(search(fixed, 'elections'));
    expect(groups.map((g) => g.label)).toEqual(['Elections', 'Help']);
  });
});

describe('text helpers', () => {
  it('turns Markdown into plain text', () => {
    expect(plainText('## Notes\n- [Pre-Clerkship](https://x.test) and **bold**')).toBe('Notes Pre-Clerkship and bold');
  });
  it('cuts a snippet around the first match', () => {
    const text = `${'word '.repeat(60)}the wellness guide is here ${'more '.repeat(60)}`;
    const s = snippet(text, ['wellness']);
    expect(s).toContain('wellness guide');
    expect(s.startsWith('... ')).toBe(true);
    expect(s.length).toBeLessThan(180);
  });
});

describe('without Supabase', () => {
  it('falls back to the built-in pages, members, documents and clubs', async () => {
    const live = await liveEntries(null, COUNCIL_MAILBOXES);
    const all = [...fixed, ...live];
    expect(search(all, 'mistreatment').map((h) => h.url)).toContain('/wellness/');
    expect(search(all, 'constitution').some((h) => h.kind === 'document')).toBe(true);
    expect(search(all, 'privacy').map((h) => h.url)).toContain('/privacy/');
    expect(live.some((e) => e.kind === 'club')).toBe(true);
  });
});
