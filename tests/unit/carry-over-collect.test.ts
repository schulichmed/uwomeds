import { describe, expect, it } from 'vitest';
import { backupFiles, collectProgress } from '../../notice/carry-over.js';
import { cleanPayload } from '../../src/lib/carry-over';

function store(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return { length: keys.length, key: (i: number) => keys[i] ?? null, getItem: (k: string) => entries[k] ?? null };
}

describe('collectProgress', () => {
  it('takes only the four MedFriend key families', () => {
    const got = collectProgress(
      store({
        'nsq.fom.v1.b1': '{"q1":{"lastTs":1}}',
        'memo:nsq.fom.v1.': '{"v":1,"memos":{}}',
        'reset:nsq.fom.v1.': '{}',
        'pc-theme': '"dark"',
        'pc-visitor': 'abc123',
        'firebase:authUser': 'secret',
      }),
    );
    expect(Object.keys(got).sort()).toEqual(['memo:nsq.fom.v1.', 'nsq.fom.v1.b1', 'pc-theme', 'reset:nsq.fom.v1.']);
  });
  it('gives nothing for an empty store', () => {
    expect(collectProgress(store({}))).toEqual({});
  });
});

describe('backupFiles', () => {
  it('writes one MedFriend version 3 file per course', () => {
    const files = backupFiles(
      {
        'nsq.fom.v1.b1': '{"q1":{"lastTs":1}}',
        'nsq.fom.v1.b2': '{"q9":{"lastTs":2}}',
        'memo:nsq.fom.v1.': '{"v":1,"memos":{"q1":{"t":"remember","ts":5}}}',
        'nsq.pom1.v1.cardio': '{}',
      },
      new Date('2026-12-18T12:00:00Z'),
    );
    expect(files.map((f: { name: string }) => f.name).sort()).toEqual(['fom-progress-2026-12-18.json', 'pom1-progress-2026-12-18.json']);
    const fom = JSON.parse(files.find((f: { name: string }) => f.name.startsWith('fom'))?.json ?? '{}');
    expect(fom.version).toBe(3);
    expect(Object.keys(fom.blocks).sort()).toEqual(['b1', 'b2']);
    expect(fom.memos).toEqual({ store: 'nsq.fom.v1.', items: { q1: { t: 'remember', ts: 5 } } });
  });
});

describe('cleanPayload (the API side)', () => {
  it('keeps MedFriend keys whose values parse, drops the rest', () => {
    expect(cleanPayload({ 'nsq.fom.v1.b1': '{"q1":{}}', 'pc-visitor': 'x', 'nsq.fom.v1.b2': '{broken' })).toEqual({ 'nsq.fom.v1.b1': { q1: {} } });
    expect(cleanPayload({ 'pc-visitor': 'x' })).toBeNull();
    expect(cleanPayload([1])).toBeNull();
  });
});
