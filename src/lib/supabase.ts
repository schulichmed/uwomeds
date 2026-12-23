/** Supabase client for server routes. The session lives in httpOnly cookies, so every
 *  server route (and later the MedFriend gate) can see who is signed in. */
import { createServerClient as createSsrClient, parseCookieHeader } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AstroCookies } from 'astro';

interface Ctx {
  request: Request;
  cookies: AstroCookies;
  locals: App.Locals;
}

/** Null when the Supabase secrets aren't set yet (sign-in shows "not set up"). */
export function createServerClient(ctx: Ctx): SupabaseClient | null {
  const env = ctx.locals.runtime?.env;
  if (!env?.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;
  const secure = new URL(ctx.request.url).protocol === 'https:';
  return createSsrClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () =>
        parseCookieHeader(ctx.request.headers.get('cookie') ?? '').map((c) => ({ name: c.name, value: c.value ?? '' })),
      setAll: (list) =>
        list.forEach(({ name, value, options }) =>
          ctx.cookies.set(name, value, { ...options, path: '/', httpOnly: true, secure, sameSite: 'lax' }),
        ),
    },
  });
}

/** A readable (not httpOnly) cookie with the signed-in email, for the header on static
 *  pages. Display only: the server never trusts it. */
export const WHO_COOKIE = 'uwomeds_who';

export function setWhoCookie(ctx: Ctx, email: string): void {
  const secure = new URL(ctx.request.url).protocol === 'https:';
  ctx.cookies.set(WHO_COOKIE, email, { path: '/', sameSite: 'lax', secure, maxAge: 60 * 60 * 24 * 30 });
}

export function clearWhoCookie(ctx: Ctx): void {
  ctx.cookies.delete(WHO_COOKIE, { path: '/' });
  ctx.cookies.delete(NAV_COOKIE, { path: '/' });
}

/** A readable cookie with the header's extra links (the user's clubs, and whether to show
 *  Admin), so static pages can show them. Display only: every page checks access itself.
 *  It lasts 12 hours, and sign-in refreshes it. */
export const NAV_COOKIE = 'uwomeds_nav';

export interface NavInfo {
  clubs: { slug: string; name: string }[];
  admin: boolean;
  /** Guide areas the roles open (src/lib/guide.ts), for the tour of your role. */
  areas?: string[];
  /** The council position, when signed in with its mailbox. */
  position?: string;
}

export function setNavCookie(ctx: Ctx, nav: NavInfo): void {
  const secure = new URL(ctx.request.url).protocol === 'https:';
  ctx.cookies.set(NAV_COOKIE, JSON.stringify(nav), { path: '/', sameSite: 'lax', secure, maxAge: 60 * 60 * 12 });
}

/** Only same-site paths, so `next` can't send someone to another site. */
export function safeNext(raw: string | null | undefined): string {
  const n = (raw ?? '').trim();
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/';
}
