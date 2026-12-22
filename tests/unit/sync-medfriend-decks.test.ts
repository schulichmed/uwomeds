import { describe, expect, it } from 'vitest';
import { changedDecks } from '../../scripts/sync-medfriend-decks.mjs';

describe('sync-medfriend-decks', () => {
  const decks = [
    { path: 'fom/anki/b1.apkg', sha256: 'aa' },
    { path: 'pom2/anki/endo.apkg', sha256: 'bb' },
  ];

  it('uploads everything the first time', () => {
    expect(changedDecks(decks, {})).toEqual(decks);
  });

  it('uploads only decks whose hash changed or that are new', () => {
    expect(changedDecks(decks, { 'fom/anki/b1.apkg': 'aa', 'pom2/anki/endo.apkg': 'old' })).toEqual([decks[1]]);
    expect(changedDecks(decks, { 'fom/anki/b1.apkg': 'aa' })).toEqual([decks[1]]);
  });

  it('uploads nothing when all match', () => {
    expect(changedDecks(decks, { 'fom/anki/b1.apkg': 'aa', 'pom2/anki/endo.apkg': 'bb' })).toEqual([]);
  });
});
