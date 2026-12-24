import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { isProgressKey, isStorePrefix } from '../../src/lib/progress-merge';

/* public/medfriend-account.js against a stand-in for /api/medfriend/progress/ that applies
   the real name rules, so a MedFriend store the API would refuse fails here. */
interface Backend {
  pull: (uid: string, prefix: string, since: number) => Promise<{ k: string; d: string; ts: number }[]>;
  update: (uid: string, prefix: string, key: string, fn: (cur: string | null) => string | null) => Promise<void>;
  wipe: (uid: string, prefixes: string[]) => Promise<unknown>;
}

const inStore = (key: string, prefix: string) => key.startsWith(prefix) || key === `memo:${prefix}` || key === `reset:${prefix}`;

function load() {
  const rows = new Map<string, string>();
  const reply = (status: number, body: unknown) => ({ status, ok: status < 300, json: async () => body });
  const fetch = async (url: string, opts: { method: string; body?: string }) => {
    const q = new URL(url, 'https://uwomeds.com').searchParams;
    const body = opts.body ? JSON.parse(opts.body) : {};
    if (opts.method === 'PUT') {
      if (!isProgressKey(body.key)) return reply(400, { error: 'Unknown key.' });
      rows.set(body.key, body.d);
      return reply(200, { ver: 1 });
    }
    if (opts.method === 'DELETE') {
      if (!body.prefixes.every(isStorePrefix)) return reply(400, { error: 'Unknown course.' });
      for (const k of [...rows.keys()]) if (body.prefixes.some((p: string) => inStore(k, p))) rows.delete(k);
      return reply(200, { deleted: 1 });
    }
    const key = q.get('key');
    if (key !== null) return isProgressKey(key) ? reply(200, { d: rows.get(key) ?? null, ver: null }) : reply(400, {});
    const prefix = q.get('prefix') ?? '';
    if (!isStorePrefix(prefix)) return reply(400, { error: 'Unknown course.' });
    return reply(200, { rows: [...rows].filter(([k]) => inStore(k, prefix)).map(([k, d]) => ({ k, d, ts: 1 })) });
  };
  const window: Record<string, unknown> = { localStorage: { setItem() {} } };
  runInNewContext(readFileSync('public/medfriend-account.js', 'utf8'), { window, fetch, document: {} });
  return { rows, backend: window.PORTAL_SYNC_MOCK as Backend };
}

describe('medfriend-account.js store names', () => {
  let page: ReturnType<typeof load>;
  beforeEach(() => {
    page = load();
  });

  it.each(['mxt.v1.', 'nsq.v1.'])('saves %s and reads it back under the same names', async (prefix) => {
    const keys = [`${prefix}films`, `memo:${prefix}`, `reset:${prefix}`];
    for (const k of keys) await page.backend.update('u1', prefix, k, () => '{"a":{"lastTs":1}}');
    expect((await page.backend.pull('u1', prefix, 0)).map((r) => r.k)).toEqual(keys);
  });

  it('hands update() what is already saved', async () => {
    await page.backend.update('u1', 'mxt.v1.', 'mxt.v1.films', () => '{"a":1}');
    let seen: string | null = null;
    await page.backend.update('u1', 'mxt.v1.', 'mxt.v1.films', (cur) => ((seen = cur), null));
    expect(seen).toBe('{"a":1}');
  });

  it('leaves the course names as they were, so saved progress is still found', async () => {
    await page.backend.update('u1', 'nsq.v1.', 'nsq.v1.b1', () => '{}');
    expect([...page.rows.keys()]).toEqual(['nsq.v1.b1']);
  });

  it('keeps imaging apart from the courses, and deletes every store at once', async () => {
    await page.backend.update('u1', 'mxt.v1.', 'mxt.v1.films', () => '{}');
    await page.backend.update('u1', 'nsq.v1.', 'nsq.v1.b1', () => '{}');
    expect((await page.backend.pull('u1', 'nsq.v1.', 0)).map((r) => r.k)).toEqual(['nsq.v1.b1']);
    await page.backend.wipe('u1', ['nsq.v1.', 'mxt.v1.']);
    expect(page.rows.size).toBe(0);
  });
});
