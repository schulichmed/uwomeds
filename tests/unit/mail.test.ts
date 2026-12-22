import { describe, expect, it, vi } from 'vitest';
import { BREVO_URL, sendMail } from '../../src/lib/mail';

function fakeFetch(status = 201) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response('{}', { status }));
}
const msg = { to: ['a@uwo.ca', 'b@uwo.ca'], subject: 'Hello', text: 'Body', replyTo: 'r@uwo.ca' };

describe('sendMail', () => {
  it('posts to Brevo with the key, sender and recipients', async () => {
    const f = fakeFetch();
    expect(await sendMail({ BREVO_API_KEY: 'test-key' }, msg, f)).toBe('sent');
    expect(f).toHaveBeenCalledOnce();
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(BREVO_URL);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['api-key']).toBe('test-key');
    const body = JSON.parse(String(init?.body));
    expect(body.sender).toEqual({ name: 'Hippocratic Council', email: 'noreply@uwomeds.com' });
    expect(body.to).toEqual([{ email: 'a@uwo.ca' }, { email: 'b@uwo.ca' }]);
    expect(body.replyTo).toEqual({ email: 'r@uwo.ca' });
    expect(body.subject).toBe('Hello');
    expect(body.textContent).toBe('Body');
  });

  it('throws when Brevo refuses', async () => {
    await expect(sendMail({ BREVO_API_KEY: 'test-key' }, msg, fakeFetch(400))).rejects.toThrow(/400/);
  });

  it('copies cc addresses once, never repeating a to address', async () => {
    const f = fakeFetch();
    await sendMail({ BREVO_API_KEY: 'k' }, { ...msg, cc: ['a@uwo.ca', 'c@uwindsor.ca', 'c@uwindsor.ca'] }, f);
    expect(JSON.parse(String(f.mock.calls[0][1]?.body)).cc).toEqual([{ email: 'c@uwindsor.ca' }]);
  });

  it('sends nothing with no recipients', async () => {
    const f = fakeFetch();
    expect(await sendMail({ BREVO_API_KEY: 'k' }, { ...msg, to: [] }, f)).toBe('skipped');
    expect(f).not.toHaveBeenCalled();
  });

  it('sends nothing in supabase-only mode or without a key', async () => {
    const f = fakeFetch();
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await sendMail({ BREVO_API_KEY: 'k', MAIL_MODE: 'supabase-only' }, msg, f)).toBe('skipped');
    expect(await sendMail({}, msg, f)).toBe('skipped');
    expect(f).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join(' ')).not.toContain('a@uwo.ca');
    log.mockRestore();
  });

  it('sends to Mailpit in mailpit mode', async () => {
    const f = fakeFetch(200);
    await sendMail({ MAIL_MODE: 'mailpit', MAILPIT_URL: 'http://127.0.0.1:54324/' }, msg, f);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:54324/api/v1/send');
    const body = JSON.parse(String(init?.body));
    expect(body.From).toEqual({ Email: 'noreply@uwomeds.com', Name: 'Hippocratic Council' });
    expect(body.To).toEqual([{ Email: 'a@uwo.ca' }, { Email: 'b@uwo.ca' }]);
  });
});
