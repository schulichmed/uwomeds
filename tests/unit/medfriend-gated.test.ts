import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { canReadGated, gatedFile, isGatedBlock } from '../../src/lib/medfriend-gated';

describe('gated block names', () => {
  it('takes the slugs MedFriend uses', () => {
    for (const b of ['b1', 'b4', 'cardio', 'endo', 'msk', 'ecg', 'neuro-2']) expect(isGatedBlock(b), b).toBe(true);
    expect(gatedFile('b1')).toBe('b1.json');
  });

  it('refuses anything that is not one plain name', () => {
    for (const b of ['', 'B1', '../b1', 'b1.json', 'a/b', '-b1', 'x'.repeat(33), 'b1 ']) expect(isGatedBlock(b), b).toBe(false);
  });
});

describe('canReadGated', () => {
  it('lets signed-in Western accounts read, on either domain', () => {
    expect(canReadGated({ email: 'student1@uwo.ca' }, 'student')).toBe(true);
    expect(canReadGated({ email: 'Student1@Meds.UWO.ca' }, 'student')).toBe(true);
  });

  it('refuses signed-out, blocked and non-Western accounts', () => {
    expect(canReadGated(null, null)).toBe(false);
    expect(canReadGated({ email: 'student1@uwo.ca' }, null)).toBe(false);
    expect(canReadGated({ email: 'guest@example.com' }, 'student')).toBe(false);
    expect(canReadGated({ email: 'x@notuwo.ca' }, 'student')).toBe(false);
  });
});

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

const url = (b: string) => `/api/medfriend/gated/?block=${b}`;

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

  it('resolves {block: rows}, with [] for a block not uploaded, not an array, or failing', async () => {
    const got = await sync().gated(['b1', 'b2', 'bad', 'down']);
    expect(got).toEqual({ b1: [{ qid: 'q1' }, { qid: 'q2' }], b2: [], bad: [], down: [] });
    expect(page.calls).toEqual([url('b1'), url('b2'), url('bad'), url('down')]);
  });

  it('reads the class ECGs the same way', async () => {
    expect(await sync().gated(['ecg'])).toEqual({ ecg: [{ id: 'e1' }] });
  });

  it('resolves null when the reader may not see them', async () => {
    page = loadAccount({ [url('b1')]: { status: 403 }, [url('b2')]: { status: 200, body: [] } });
    expect(await sync().gated(['b1', 'b2'])).toBeNull();
    page = loadAccount({ [url('b1')]: { status: 401 } });
    expect(await sync().gated(['b1'])).toBeNull();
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

/* The route, with Supabase and the session stubbed. */
const download = vi.fn();
vi.mock('../../src/lib/supabase', () => ({
  createServerClient: () => ({ storage: { from: () => ({ download }) } }),
}));

describe('GET /api/medfriend/gated/', async () => {
  const { GET } = await import('../../src/pages/api/medfriend/gated');
  const call = (block: string, user: { id: string; email: string } | null, role: string | null = 'student') =>
    GET({
      locals: { user, role },
      url: new URL(`https://uwomeds.com/api/medfriend/gated/?block=${encodeURIComponent(block)}`),
      request: new Request('https://uwomeds.com/api/medfriend/gated/'),
    } as never) as Promise<Response>;
  const student = { id: 'u1', email: 'student1@uwo.ca' };

  beforeEach(() => download.mockReset());

  it('passes the uploaded file through, never cached', async () => {
    download.mockResolvedValue({ data: new Blob(['[{"qid":"q1"}]']), error: null });
    const res = await call('b1', student);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await res.json()).toEqual([{ qid: 'q1' }]);
    expect(download).toHaveBeenCalledWith('b1.json');
  });

  it('says 404 for a block not uploaded and 502 when Storage fails', async () => {
    download.mockResolvedValue({ data: null, error: { message: 'Object not found', statusCode: '404' } });
    expect((await call('b2', student)).status).toBe(404);
    download.mockResolvedValue({ data: null, error: { message: 'boom', statusCode: '500' } });
    expect((await call('b2', student)).status).toBe(502);
  });

  it('refuses signed-out, blocked and non-Western readers before reading anything', async () => {
    expect((await call('b1', null, null)).status).toBe(401);
    expect((await call('b1', student, null)).status).toBe(403);
    expect((await call('b1', { id: 'u2', email: 'guest@example.com' })).status).toBe(403);
    expect(download).not.toHaveBeenCalled();
  });

  it('refuses a name that is not a block', async () => {
    expect((await call('../b1', student)).status).toBe(400);
    expect(download).not.toHaveBeenCalled();
  });
});
