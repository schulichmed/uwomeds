import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/* public/medfriend-account.js, run as a page would run it, then sync.js's assignment. */
type Reply = { status: number; body?: unknown };
function loadAccount(replies: Record<string, Reply>) {
  const calls: string[] = [];
  const fetch = vi.fn(async (url: string) => {
    calls.push(url);
    const r = replies[url] ?? { status: 500 };
    return { status: r.status, ok: r.status >= 200 && r.status < 300, json: async () => r.body };
  });
  const window: Record<string, unknown> = {
    localStorage: { setItem() {} },
    location: { pathname: '/medfriend/fom/b1', search: '', href: '' },
    console: { warn() {} },
  };
  runInNewContext(readFileSync('public/medfriend-account.js', 'utf8'), {
    window,
    fetch,
    document: {},
    encodeURIComponent,
    Promise,
    Array,
    String,
    Error,
    Object,
    Math,
    JSON,
  });
  return { window, calls };
}

const url = (b: string) => `/medfriend/gated/${b}.json`;

describe('medfriend-account.js gated()', () => {
  let page: ReturnType<typeof loadAccount>;
  const sync = () => {
    // What sync.js does when it runs: its own gated(), which would ask Firestore.
    page.window.PORTAL_SYNC = { touch() {}, gated: () => Promise.resolve('firestore') };
    return page.window.PORTAL_SYNC as { gated: (b: string[]) => Promise<unknown>; touch: () => void };
  };

  beforeEach(() => {
    page = loadAccount({
      [url('b1')]: { status: 200, body: [{ qid: 'q1' }, { qid: 'q2' }] },
      [url('b2')]: { status: 404, body: { error: 'Not uploaded.' } },
      [url('ecg')]: { status: 200, body: [{ id: 'e1' }] },
      [url('bad')]: { status: 200, body: { not: 'an array' } },
      [url('down')]: { status: 502 },
    });
  });

  it("replaces sync.js's gated() and keeps the rest of PORTAL_SYNC", () => {
    const S = sync();
    expect(typeof S.touch).toBe('function');
    expect(S.gated(['b1'])).not.toBe('firestore');
  });

  it('resolves {block: rows}, with [] for a block with no file, not an array, or failing', async () => {
    const got = await sync().gated(['b1', 'b2', 'bad', 'down']);
    expect(got).toEqual({ b1: [{ qid: 'q1' }, { qid: 'q2' }], b2: [], bad: [], down: [] });
    expect(page.calls).toEqual([url('b1'), url('b2'), url('bad'), url('down')]);
  });

  it('never asks for a name that is not a block', async () => {
    expect(await sync().gated(['../b1'])).toEqual({ '../b1': [] });
    expect(page.calls).toEqual([]);
  });

  it('reads the class ECGs the same way', async () => {
    expect(await sync().gated(['ecg'])).toEqual({ ecg: [{ id: 'e1' }] });
  });

  it('leaves a block empty, so it stays locked, when the gate refuses it', async () => {
    page = loadAccount({ [url('ecg')]: { status: 404 } });
    expect(await sync().gated(['ecg'])).toEqual({ ecg: [] });
  });

  it("gives sync.js's own path a verified reader and readGated, should it run instead", async () => {
    page = loadAccount({
      '/api/medfriend/progress/?me=1': { status: 200, body: { user: { id: 'u1', email: 'student1@uwo.ca' } } },
      [url('b1')]: { status: 200, body: [{ qid: 'q1' }] },
    });
    const mock = page.window.PORTAL_SYNC_MOCK as {
      init: () => Promise<void>;
      onUser: (cb: (u: unknown) => void) => void;
      refresh: () => Promise<unknown>;
      readGated: (b: string) => Promise<unknown>;
    };
    await mock.init();
    let user: unknown;
    mock.onUser((u) => (user = u));
    expect(user).toMatchObject({ uid: 'u1', email: 'student1@uwo.ca', verified: true });
    expect(await mock.refresh()).toMatchObject({ verified: true });
    expect(await mock.readGated('b1')).toEqual([{ qid: 'q1' }]);
  });
});

