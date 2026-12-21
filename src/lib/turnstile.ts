/** Cloudflare Turnstile, the contact form's spam check (plan Task 13). Fails closed: no
 *  secret or no token means no. */

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** The widget's site key is public. Set TURNSTILE_SITE_KEY at runtime (tests use
 *  Cloudflare's always-pass test key), or put the beta's key here once it exists. */
export const TURNSTILE_SITE_KEY = '';

export interface TurnstileEnv {
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
}

export function turnstileSiteKey(env: TurnstileEnv | undefined): string {
  return env?.TURNSTILE_SITE_KEY || TURNSTILE_SITE_KEY;
}

export async function verifyTurnstile(
  env: TurnstileEnv | undefined,
  token: string | null | undefined,
  ip: string | null | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!env?.TURNSTILE_SECRET_KEY || !token) return false;
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET_KEY);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetchImpl(SITEVERIFY_URL, { method: 'POST', body });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
