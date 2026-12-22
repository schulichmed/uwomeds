import { describe, expect, it, vi } from 'vitest';
import { SITEVERIFY_URL, verifyTurnstile } from '../../src/lib/turnstile';

const ok = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe('verifyTurnstile', () => {
  it('is true when Cloudflare says success', async () => {
    const f = ok({ success: true });
    expect(await verifyTurnstile({ TURNSTILE_SECRET_KEY: 's' }, 'tok', '1.2.3.4', f)).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(SITEVERIFY_URL);
    const form = init.body as FormData;
    expect(form.get('secret')).toBe('s');
    expect(form.get('response')).toBe('tok');
    expect(form.get('remoteip')).toBe('1.2.3.4');
  });
  it('is false on success:false', async () => {
    expect(await verifyTurnstile({ TURNSTILE_SECRET_KEY: 's' }, 'tok', null, ok({ success: false }))).toBe(false);
  });
  it('is false without a secret or a token, without asking Cloudflare', async () => {
    const f = ok({ success: true });
    expect(await verifyTurnstile({}, 'tok', null, f)).toBe(false);
    expect(await verifyTurnstile({ TURNSTILE_SECRET_KEY: 's' }, '', null, f)).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it('is false when Cloudflare fails', async () => {
    expect(await verifyTurnstile({ TURNSTILE_SECRET_KEY: 's' }, 'tok', null, ok({}, 500))).toBe(false);
    const boom = vi.fn(async () => { throw new Error('down'); });
    expect(await verifyTurnstile({ TURNSTILE_SECRET_KEY: 's' }, 'tok', null, boom)).toBe(false);
  });
});
